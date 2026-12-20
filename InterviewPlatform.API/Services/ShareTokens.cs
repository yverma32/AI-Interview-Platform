using System.Security.Cryptography;
using System.Text;

namespace InterviewPlatform.API.Services;

/// <summary>
/// Unguessable public ids without a DB column: "{id}.{hmac}". Purpose ("s" = scorecard, "r" = referral)
/// is mixed into the MAC so a referral code can't be replayed as a share token or vice versa.
/// </summary>
public static class ShareTokens
{
    public static string Sign(int id, string purpose, string secret) => $"{id}.{Mac(id, purpose, secret)}";

    public static bool TryVerify(string? token, string purpose, string secret, out int id)
    {
        id = 0;
        var parts = token?.Split('.');
        if (parts is not { Length: 2 } || !int.TryParse(parts[0], out var parsed)) return false;
        if (!CryptographicOperations.FixedTimeEquals(
                Encoding.ASCII.GetBytes(parts[1]), Encoding.ASCII.GetBytes(Mac(parsed, purpose, secret))))
            return false;
        id = parsed;
        return true;
    }

    private static string Mac(int id, string purpose, string secret)
    {
        var hash = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes($"{purpose}:{id}"));
        return Convert.ToBase64String(hash, 0, 9).Replace('+', '-').Replace('/', '_'); // 72 bits, 12 url-safe chars
    }
}
