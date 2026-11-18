package app.ji.training.core

import android.content.Context
import app.ji.training.BuildConfig
import app.ji.training.core.net.ApiClient
import app.ji.training.core.net.AuthRepository
import app.ji.training.core.storage.SecureSessionStore

class AppContainer(context: Context) {
    val store = SecureSessionStore(context)
    val api = ApiClient(BuildConfig.API_BASE_URL, store)
    val auth = AuthRepository(api)
    val notices = NoticeBus()
}
