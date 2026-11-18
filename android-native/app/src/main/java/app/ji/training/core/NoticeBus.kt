package app.ji.training.core

import androidx.annotation.StringRes
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow

data class Notice(@StringRes val messageRes: Int, val args: List<Any> = emptyList())

class NoticeBus {
    private val _events = MutableSharedFlow<Notice>(extraBufferCapacity = 8)
    val events: SharedFlow<Notice> = _events.asSharedFlow()

    fun show(@StringRes messageRes: Int, vararg args: Any) {
        _events.tryEmit(Notice(messageRes, args.toList()))
    }
}
