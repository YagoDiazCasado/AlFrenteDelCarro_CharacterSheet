/*
 * RuleDto.cs
 * Wire contracts for the global Rules tab entries.
 */
namespace RpgSheet.Api.Dtos;

public record RuleEntryDto(int Id, string Title, string Content, int Sort);
public record UpsertRuleDto(string Title, string Content);
