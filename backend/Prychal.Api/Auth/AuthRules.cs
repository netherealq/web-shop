using System.Text.RegularExpressions;

namespace Prychal.Api.Auth;

public static partial class AuthRules
{
    [GeneratedRegex(@"\A[a-zA-Z0-9_]{3,20}\z", RegexOptions.CultureInvariant)]
    private static partial Regex UsernameRegex();

    public static bool ValidUsername(string username) => UsernameRegex().IsMatch(username);

    public static string? PasswordError(string? password)
    {
        if (string.IsNullOrEmpty(password)) return "Введіть пароль";
        if (password.Length < 8) return "Мінімум 8 символів";
        if (password.Length > 64) return "Максимум 64 символи";
        if (!Regex.IsMatch(password, @"\p{L}") ||
            !password.Any(c => c is >= '0' and <= '9'))
            return "Додайте літери й цифри";
        return null;
    }
}
