namespace ZhkhSupport.Api.Models;

public sealed record CreateOrderRequest(
    int? ServiceId,
    string? ClientName,
    string? ClientPhone,
    DateTime? OrderDate,
    string? Comment);
