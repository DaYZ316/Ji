package io.github.dayz316.modularityfixtures.hidden.first;

// Intentionally invalid dependency, used only to prove the architecture gate rejects it.
public class First {
    io.github.dayz316.modularityfixtures.hidden.second.internal.Hidden dependency;
}
