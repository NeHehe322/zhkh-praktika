namespace ZhkhSupport.Api.Models;

public sealed record Order(
    int OrderId,
    string ServiceTitle,
    string StatusName,
    string ClientName,
    string ClientPhone,
    DateTime OrderDate,
    string? Comment,
    DateTime CreatedAt);
