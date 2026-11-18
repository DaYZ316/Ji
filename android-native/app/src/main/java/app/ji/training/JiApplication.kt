package app.ji.training

import android.app.Application
import app.ji.training.core.AppContainer

class JiApplication : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
    }
}
