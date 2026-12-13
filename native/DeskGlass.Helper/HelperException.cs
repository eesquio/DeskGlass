namespace DeskGlass.Helper;

/// <summary>Falha prevista, com um código que o app entende ("not-found", "denied").</summary>
public sealed class HelperException(string code, string message) : Exception(message)
{
    public string Code { get; } = code;
}
