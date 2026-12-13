using Microsoft.EntityFrameworkCore;
using StaySpace.Application.Common.Exceptions;
using StaySpace.Application.Features.Community.DTOs;
using StaySpace.Application.Features.Community.Services;
using StaySpace.Domain.Entities.Community;
using StaySpace.Domain.Entities.Discovery;
using StaySpace.Infrastructure.Persistence;

namespace StaySpace.Infrastructure.Services;

public class NeighborhoodService : INeighborhoodService
{
    private const int DailyPostLimit = 20;
    private readonly StaySpaceDbContext _context;

    public NeighborhoodService(StaySpaceDbContext context) => _context = context;

    public async Task<List<QuestionDto>> GetQuestionsAsync(Guid? viewerId, bool isAdmin, string? area, CancellationToken ct = default)
    {
        var query = _context.NeighborhoodQuestions.AsNoTracking().Where(q => !q.IsDeleted);
        if (!string.IsNullOrWhiteSpace(area))
        {
            var needle = area.Trim().ToLower();
            query = query.Where(q => q.Area.ToLower().Contains(needle) || q.City.ToLower().Contains(needle));
        }

        var questions = await query.OrderByDescending(q => q.CreatedAt).Take(50).ToListAsync(ct);
        var ids = questions.Select(q => q.Id).ToList();
        var answers = await _context.NeighborhoodAnswers.AsNoTracking()
            .Where(a => ids.Contains(a.QuestionId) && !a.IsDeleted)
            .OrderBy(a => a.CreatedAt)
            .ToListAsync(ct);

        var authorIds = questions.Select(q => q.AuthorId).Concat(answers.Select(a => a.AuthorId)).Distinct().ToList();
        var authors = await _context.Users.AsNoTracking()
            .Where(u => authorIds.Contains(u.Id))
            .Select(u => new { u.Id, u.FullName, u.Role, u.IsDeleted })
            .ToDictionaryAsync(u => u.Id, ct);

        string NameOf(Guid id) => authors.TryGetValue(id, out var a) && !a.IsDeleted ? Text.FirstName(a.FullName) : "Member";

        return questions.Select(q => new QuestionDto
        {
            Id = q.Id,
            Area = q.Area,
            City = q.City,
            Body = q.Body,
            AuthorName = NameOf(q.AuthorId),
            CanDelete = isAdmin || q.AuthorId == viewerId,
            CreatedAt = Text.AsUtc(q.CreatedAt),
            Answers = answers.Where(a => a.QuestionId == q.Id).Select(a => new AnswerDto
            {
                Id = a.Id,
                Body = a.Body,
                AuthorName = NameOf(a.AuthorId),
                AuthorRole = authors.TryGetValue(a.AuthorId, out var author) ? author.Role.ToString() : string.Empty,
                CanDelete = isAdmin || a.AuthorId == viewerId,
                CreatedAt = Text.AsUtc(a.CreatedAt)
            }).ToList()
        }).ToList();
    }

    public async Task<Guid> AskAsync(Guid userId, CreateQuestionDto dto, CancellationToken ct = default)
    {
        await EnsureCanPostAsync(userId, ct);
        if (string.IsNullOrWhiteSpace(dto.Area))
            throw new ValidationException("Please name the area you are asking about.");

        var question = new NeighborhoodQuestion
        {
            AuthorId = userId,
            Area = Text.Clip(dto.Area, 120),
            City = Text.Clip(dto.City, 80),
            Body = CleanBody(dto.Body, 10, 500)
        };
        _context.NeighborhoodQuestions.Add(question);
        await _context.SaveChangesAsync(ct);
        return question.Id;
    }

    public async Task<Guid> AnswerAsync(Guid userId, Guid questionId, CreateAnswerDto dto, CancellationToken ct = default)
    {
        await EnsureCanPostAsync(userId, ct);
        var question = await _context.NeighborhoodQuestions.AsNoTracking()
            .FirstOrDefaultAsync(q => q.Id == questionId && !q.IsDeleted, ct)
            ?? throw new NotFoundException("This question is no longer available.");

        var answer = new NeighborhoodAnswer { AuthorId = userId, QuestionId = questionId, Body = CleanBody(dto.Body, 2, 1000) };
        _context.NeighborhoodAnswers.Add(answer);
        if (question.AuthorId != userId)
        {
            _context.Notifications.Add(new Notification
            {
                UserId = question.AuthorId,
                Title = "আপনার প্রশ্নের উত্তর এসেছে / New answer",
                Message = Text.Clip(answer.Body, 100),
                Category = "System",
                TargetUrl = "/neighborhood"
            });
        }
        await _context.SaveChangesAsync(ct);
        return answer.Id;
    }

    public async Task DeleteQuestionAsync(Guid userId, bool isAdmin, Guid questionId, CancellationToken ct = default)
    {
        var changed = await _context.NeighborhoodQuestions
            .Where(q => q.Id == questionId && !q.IsDeleted && (isAdmin || q.AuthorId == userId))
            .ExecuteUpdateAsync(s => s.SetProperty(q => q.IsDeleted, true), ct);
        if (changed == 0) throw new NotFoundException("Question not found.");
    }

    public async Task DeleteAnswerAsync(Guid userId, bool isAdmin, Guid answerId, CancellationToken ct = default)
    {
        var changed = await _context.NeighborhoodAnswers
            .Where(a => a.Id == answerId && !a.IsDeleted && (isAdmin || a.AuthorId == userId))
            .ExecuteUpdateAsync(s => s.SetProperty(a => a.IsDeleted, true), ct);
        if (changed == 0) throw new NotFoundException("Answer not found.");
    }

    private async Task EnsureCanPostAsync(Guid userId, CancellationToken ct)
    {
        var verified = await _context.Users.AnyAsync(u => u.Id == userId && u.IsEmailVerified && u.IsActive && !u.IsDeleted, ct);
        if (!verified)
            throw new ValidationException("Only members with a verified email can post here.");

        var since = DateTime.UtcNow.AddDays(-1);
        var recent = await _context.NeighborhoodQuestions.CountAsync(q => q.AuthorId == userId && q.CreatedAt > since, ct)
                     + await _context.NeighborhoodAnswers.CountAsync(a => a.AuthorId == userId && a.CreatedAt > since, ct);
        if (recent >= DailyPostLimit)
            throw new ValidationException("You have reached today's posting limit. Please try again tomorrow.");
    }

    private static string CleanBody(string? body, int min, int max)
    {
        var text = Text.Clip(ChatService.MaskPhonesInText(body ?? string.Empty), max);
        if (text.Length < min)
            throw new ValidationException("Please write a little more.");
        return text;
    }
}
