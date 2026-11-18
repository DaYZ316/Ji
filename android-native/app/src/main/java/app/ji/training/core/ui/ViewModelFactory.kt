package app.ji.training.core.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory

inline fun <reified VM : ViewModel> viewModelFactoryOf(
    crossinline create: () -> VM,
): ViewModelProvider.Factory = viewModelFactory {
    initializer<VM> { create() }
}
