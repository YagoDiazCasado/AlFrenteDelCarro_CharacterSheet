/*
 * RuleEntry.cs
 * A GLOBAL rules entry ("episode") for the Rules tab: a title + free text
 * content, ordered by Sort. Shared by everyone (campaign-wide reference),
 * editable from the UI. Seeded with the default battle rules on first run.
 */
namespace RpgSheet.Api.Models;

public class RuleEntry
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public int Sort { get; set; }
}
