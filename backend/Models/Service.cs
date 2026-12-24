namespace ZhkhSupport.Api.Models;

public sealed record Service(
    int ServiceId,
    int CategoryId,
    string Title,
    string? Description,
    decimal Price,
    string? ImageUrl);
