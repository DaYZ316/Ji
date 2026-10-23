package modularityfixtures.hidden.first;

// Intentionally invalid dependency, used only to prove the architecture gate rejects it.
public class First {
    modularityfixtures.hidden.second.internal.Hidden dependency;
}
