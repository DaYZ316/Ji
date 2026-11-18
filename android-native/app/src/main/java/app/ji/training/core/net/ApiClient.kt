package app.ji.training.core.net

import app.ji.training.core.model.Command
import app.ji.training.core.model.History
import app.ji.training.core.model.Plan
import app.ji.training.core.model.PlanSummary
import app.ji.training.core.model.Session
import app.ji.training.core.model.StartInput
import app.ji.training.core.model.User
import app.ji.training.core.storage.SecureSessionStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.net.URLEncoder
import java.util.TimeZone
import java.util.concurrent.TimeUnit

class ApiException(val status: Int, val code: String?, override val message: String) : Exception(message)

class SessionExpiredException : Exception("session expired")

class NetworkException(cause: Throwable) : Exception(cause)

@Serializable
private data class Problem(
    val title: String? = null,
    val detail: String? = null,
    val code: String? = null,
    val status: Int? = null,
)

@Serializable
private data class CsrfResponse(val token: String, val headerName: String)

@Serializable
private data class AccessResponse(val accessToken: String, val expiresAt: String? = null)

@Serializable
private data class Credentials(
    @SerialName("username") val username: String,
    @SerialName("password") val password: String,
)

private data class RawResponse(val code: Int, val body: String)

class ApiClient(baseUrl: String, private val store: SecureSessionStore) {
    private val base = baseUrl.trimEnd('/')
    private val host = base.toHttpUrl().host
    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = false
        explicitNulls = false
    }
    private val cookies = JiCookieJar(store, host)
    private val client = OkHttpClient.Builder()
        .cookieJar(cookies)
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .callTimeout(40, TimeUnit.SECONDS)
        .build()

    private var accessToken: String? = null
    private var csrfToken: String? = null
    private var csrfHeader = "X-XSRF-TOKEN"
    private val refreshMutex = Mutex()
    private val csrfMutex = Mutex()

    var onSessionExpired: (() -> Unit)? = null

    fun hasStoredSession(): Boolean = !store.refreshToken.isNullOrBlank()

    suspend fun restoreSession(): User? {
        if (!hasStoredSession()) return null
        return try {
            refreshAccess()
            me()
        } catch (expired: SessionExpiredException) {
            null
        }
    }

    suspend fun login(username: String, password: String): User {
        ensureCsrf(force = true)
        val body = json.encodeToString(Credentials.serializer(), Credentials(username, password))
        var raw = executeRaw("POST", "/api/v1/auth/login", body, csrf = true, auth = false)
        if (raw.isCsrfFailure()) {
            ensureCsrf(force = true)
            raw = executeRaw("POST", "/api/v1/auth/login", body, csrf = true, auth = false)
        }
        if (raw.code !in 200..299) throw apiError(raw)
        accessToken = json.decodeFromString(AccessResponse.serializer(), raw.body).accessToken
        store.username = username
        return me()
    }

    suspend fun logout() {
        runCatching {
            ensureCsrf()
            executeRaw("POST", "/api/v1/auth/logout", null, csrf = true, auth = true)
        }
        clearLocal()
    }

    suspend fun me(): User = get("/api/v1/users/me", User.serializer())

    suspend fun plans(): List<PlanSummary> =
        get("/api/v1/training-plans", ListSerializer(PlanSummary.serializer()))

    suspend fun plan(id: String): Plan =
        get("/api/v1/training-plans/${encode(id)}", Plan.serializer())

    suspend fun currentWorkout(): Session? {
        val body = authorized("GET", "/api/v1/workouts/current", null) ?: return null
        return json.decodeFromString(Session.serializer(), body)
    }

    suspend fun workout(id: String): Session =
        get("/api/v1/workouts/${encode(id)}", Session.serializer())

    suspend fun startWorkout(input: StartInput): Session = post(
        "/api/v1/workouts",
        json.encodeToString(StartInput.serializer(), input),
        Session.serializer(),
    )

    suspend fun command(workoutId: String, command: Command): Session = post(
        "/api/v1/workouts/${encode(workoutId)}/commands",
        json.encodeToString(Command.serializer(), command),
        Session.serializer(),
    )

    suspend fun history(page: Int, size: Int): History {
        val zone = encode(TimeZone.getDefault().id)
        return get("/api/v1/workouts?page=$page&size=$size&timeZone=$zone", History.serializer())
    }

    private suspend fun <T> get(path: String, serializer: KSerializer<T>): T {
        val body = authorized("GET", path, null)
            ?: throw ApiException(204, null, "empty response")
        return json.decodeFromString(serializer, body)
    }

    private suspend fun <T> post(path: String, body: String, serializer: KSerializer<T>): T {
        val response = authorized("POST", path, body)
            ?: throw ApiException(204, null, "empty response")
        return json.decodeFromString(serializer, response)
    }

    private suspend fun authorized(method: String, path: String, body: String?): String? {
        if (accessToken == null) refreshAccess()
        var raw = executeRaw(method, path, body, csrf = method != "GET", auth = true)
        if (raw.code == 401) {
            refreshAccess()
            raw = executeRaw(method, path, body, csrf = method != "GET", auth = true)
        }
        if (raw.isCsrfFailure()) {
            ensureCsrf(force = true)
            raw = executeRaw(method, path, body, csrf = true, auth = true)
        }
        if (raw.code == 401) {
            expireSession()
            throw SessionExpiredException()
        }
        if (raw.code !in 200..299) throw apiError(raw)
        return raw.body.takeUnless { it.isBlank() }
    }

    private suspend fun refreshAccess() {
        val before = accessToken
        refreshMutex.withLock {
            if (accessToken != null && accessToken != before) return
            if (!hasStoredSession()) throw SessionExpiredException()
            ensureCsrf(force = true)
            var raw = executeRaw("POST", "/api/v1/auth/refresh", null, csrf = true, auth = false)
            if (raw.isCsrfFailure()) {
                ensureCsrf(force = true)
                raw = executeRaw("POST", "/api/v1/auth/refresh", null, csrf = true, auth = false)
            }
            if (raw.code == 401) {
                expireSession()
                throw SessionExpiredException()
            }
            if (raw.code !in 200..299) throw apiError(raw)
            accessToken = json.decodeFromString(AccessResponse.serializer(), raw.body).accessToken
        }
    }

    private suspend fun ensureCsrf(force: Boolean = false) {
        if (!force && csrfToken != null) return
        csrfMutex.withLock {
            if (!force && csrfToken != null) return
            val raw = executeRaw("GET", "/api/v1/auth/csrf", null, csrf = false, auth = false)
            if (raw.code !in 200..299) throw apiError(raw)
            val response = json.decodeFromString(CsrfResponse.serializer(), raw.body)
            csrfToken = response.token
            csrfHeader = response.headerName
        }
    }

    private suspend fun executeRaw(
        method: String,
        path: String,
        body: String?,
        csrf: Boolean,
        auth: Boolean,
    ): RawResponse {
        if (csrf && csrfToken == null) ensureCsrf()
        val builder = Request.Builder()
            .url((base + path).toHttpUrl())
            .header("Accept", "application/json, application/problem+json")
            .header("Accept-Language", "zh-CN")
        if (auth) accessToken?.let { builder.header("Authorization", "Bearer $it") }
        if (csrf) csrfToken?.let { builder.header(csrfHeader, it) }
        val requestBody = when {
            body != null -> body.toRequestBody(JSON_MEDIA)
            method in WRITE_METHODS -> "".toRequestBody(JSON_MEDIA)
            else -> null
        }
        builder.method(method, requestBody)
        return try {
            withContext(Dispatchers.IO) {
                client.newCall(builder.build()).execute().use { response ->
                    RawResponse(response.code, response.body?.string().orEmpty())
                }
            }
        } catch (error: IOException) {
            throw NetworkException(error)
        }
    }

    private fun RawResponse.isCsrfFailure(): Boolean =
        code == 403 && runCatching {
            json.decodeFromString(Problem.serializer(), body).code
        }.getOrNull() == "CSRF_INVALID"

    private fun apiError(raw: RawResponse): ApiException {
        val problem = runCatching { json.decodeFromString(Problem.serializer(), raw.body) }.getOrNull()
        val message = problem?.detail ?: problem?.title ?: "HTTP ${raw.code}"
        return ApiException(raw.code, problem?.code, message)
    }

    private fun expireSession() {
        accessToken = null
        store.clear()
        cookies.clear()
        onSessionExpired?.invoke()
    }

    private fun clearLocal() {
        accessToken = null
        csrfToken = null
        store.clear()
        cookies.clear()
    }

    private fun encode(value: String): String = URLEncoder.encode(value, "UTF-8")

    private companion object {
        val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()
        val WRITE_METHODS = setOf("POST", "PUT", "PATCH", "DELETE")
    }
}

private class JiCookieJar(private val store: SecureSessionStore, private val host: String) : CookieJar {
    private val cookies = linkedMapOf<String, Cookie>()

    init {
        store.refreshToken?.takeIf { it.isNotBlank() }?.let { token ->
            cookies["ji_refresh"] = Cookie.Builder()
                .name("ji_refresh")
                .value(token)
                .hostOnlyDomain(host)
                .path("/api/v1/auth")
                .build()
        }
    }

    override fun loadForRequest(url: HttpUrl): List<Cookie> = cookies.values.toList()

    override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
        val now = System.currentTimeMillis()
        for (cookie in cookies) {
            if (cookie.expiresAt <= now) {
                this.cookies.remove(cookie.name)
            } else {
                this.cookies[cookie.name] = cookie
            }
        }
        store.refreshToken = this.cookies["ji_refresh"]?.value
    }

    fun clear() {
        cookies.clear()
    }
}
