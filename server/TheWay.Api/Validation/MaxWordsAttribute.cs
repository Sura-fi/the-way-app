using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;

namespace TheWay.Api.Validation;

/// <summary>
/// Rejects text with more than <see cref="Max"/> words.
///
/// Words are separated by whitespace or by the Ethiopic word separator "፡" (U+1361).
/// This is the same rule as countWords() in client/src/lib/reviews.ts. Keep the two in
/// sync, or the app could allow a reply the server then rejects.
/// </summary>
[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter)]
public sealed partial class MaxWordsAttribute : ValidationAttribute
{
    public int Max { get; }

    public MaxWordsAttribute(int max) : base("Please keep it to {1} words or fewer.")
    {
        Max = max;
    }

    public static int CountWords(string? text) =>
        string.IsNullOrWhiteSpace(text)
            ? 0
            : WordSeparators().Split(text.Trim()).Count(word => word.Length > 0);

    [GeneratedRegex(@"[\s፡]+")]
    private static partial Regex WordSeparators();

    // Not a string (or null) is left to [Required]
    public override bool IsValid(object? value) => value is not string text || CountWords(text) <= Max;

    public override string FormatErrorMessage(string name) =>
        string.Format(ErrorMessageString, name, Max);
}
