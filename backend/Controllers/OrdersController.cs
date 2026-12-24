using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using ZhkhSupport.Api.Data;
using ZhkhSupport.Api.Models;

namespace ZhkhSupport.Api.Controllers;

[ApiController]
[Route("api/orders")]
public sealed class OrdersController : ControllerBase
{
    private const int DefaultTake = 50;
    private const int MaxTake = 500;

    private static readonly Regex PhoneRegex = new(
        @"\A\+7 \([0-9]{3}\) [0-9]{3}-[0-9]{2}-[0-9]{2}\z",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private static readonly DateTime MaxOrderDate = new(9999, 12, 31, 23, 59, 59, 997);

    private readonly ZhkhRepository _repository;
    private readonly IConfiguration _configuration;

    public OrdersController(ZhkhRepository repository, IConfiguration configuration)
    {
        _repository = repository;
        _configuration = configuration;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<Order>>> GetAll(
        [FromQuery] int? take,
        [FromQuery] int? skip,
        CancellationToken cancellationToken)
    {
        if (!IsAdmin())
        {
            return AdminUnauthorized();
        }

        var pageSize = Math.Clamp(take ?? DefaultTake, 1, MaxTake);
        var offset = Math.Max(skip ?? 0, 0);
        var orders = await _repository.GetOrdersAsync(pageSize, offset, cancellationToken);
        return Ok(orders);
    }

    [HttpPost]
    public async Task<ActionResult<Order>> Create(
        [FromBody] CreateOrderRequest request,
        CancellationToken cancellationToken)
    {
        var errors = new Dictionary<string, string[]>();

        if (request.ServiceId is null or <= 0)
        {
            errors["serviceId"] = ["Выберите услугу."];
        }
        else if (!await _repository.ServiceExistsAsync(request.ServiceId.Value, cancellationToken))
        {
            errors["serviceId"] = ["Услуга не найдена."];
        }

        var clientName = request.ClientName?.Trim();
        if (string.IsNullOrEmpty(clientName))
        {
            errors["clientName"] = ["Укажите ФИО."];
        }
        else if (clientName.Length > 100)
        {
            errors["clientName"] = ["ФИО не должно превышать 100 символов."];
        }

        var clientPhone = request.ClientPhone?.Trim();
        if (string.IsNullOrEmpty(clientPhone))
        {
            errors["clientPhone"] = ["Укажите телефон."];
        }
        else if (!PhoneRegex.IsMatch(clientPhone))
        {
            errors["clientPhone"] = ["Телефон должен быть в формате +7 (999) 123-45-67."];
        }

        DateTime? orderDate = null;
        if (request.OrderDate is null)
        {
            errors["orderDate"] = ["Укажите дату и время."];
        }
        else if (!TryToLocal(request.OrderDate.Value, out var localOrderDate) || localOrderDate > MaxOrderDate)
        {
            errors["orderDate"] = ["Укажите корректную дату и время."];
        }
        else if (localOrderDate < DateTime.Now)
        {
            errors["orderDate"] = ["Дата и время не могут быть в прошлом."];
        }
        else
        {
            orderDate = localOrderDate;
        }

        var comment = request.Comment?.Trim();
        if (comment is { Length: > 500 })
        {
            errors["comment"] = ["Комментарий не должен превышать 500 символов."];
        }

        if (errors.Count > 0)
        {
            return ValidationError(errors);
        }

        var normalized = new CreateOrderRequest(
            request.ServiceId!.Value,
            clientName,
            clientPhone,
            orderDate!.Value,
            string.IsNullOrEmpty(comment) ? null : comment);

        var order = await _repository.CreateOrderAsync(normalized, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, order);
    }

    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<Order>> UpdateStatus(
        int id,
        [FromBody] UpdateStatusRequest request,
        CancellationToken cancellationToken)
    {
        if (!IsAdmin())
        {
            return AdminUnauthorized();
        }

        if (request.StatusId is null or <= 0)
        {
            return ValidationError(new Dictionary<string, string[]>
            {
                ["statusId"] = ["Выберите статус."]
            });
        }

        if (!await _repository.StatusExistsAsync(request.StatusId.Value, cancellationToken))
        {
            return ValidationError(new Dictionary<string, string[]>
            {
                ["statusId"] = ["Статус не найден."]
            });
        }

        var order = await _repository.UpdateStatusAsync(id, request.StatusId.Value, cancellationToken);
        return order is null ? OrderNotFound(id) : Ok(order);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        if (!IsAdmin())
        {
            return AdminUnauthorized();
        }

        var deleted = await _repository.DeleteOrderAsync(id, cancellationToken);
        return deleted ? NoContent() : OrderNotFound(id);
    }

    private ActionResult ValidationError(Dictionary<string, string[]> errors) =>
        ValidationProblem(new ValidationProblemDetails(errors)
        {
            Title = "Ошибка валидации",
            Status = StatusCodes.Status400BadRequest
        });

    private ObjectResult OrderNotFound(int id) =>
        Problem(
            statusCode: StatusCodes.Status404NotFound,
            title: "Заявка не найдена",
            detail: $"Заявка №{id} не найдена.");

    private bool IsAdmin()
    {
        var configuredKey = _configuration["Admin:Key"];
        if (string.IsNullOrEmpty(configuredKey))
        {
            return false;
        }

        var providedKey = Request.Headers["X-Admin-Key"].ToString();
        return string.Equals(providedKey, configuredKey, StringComparison.Ordinal);
    }

    private ObjectResult AdminUnauthorized() =>
        Problem(
            statusCode: StatusCodes.Status401Unauthorized,
            title: "Требуется ключ администратора",
            detail: "Передайте ключ администратора в заголовке X-Admin-Key.");

    private static bool TryToLocal(DateTime value, out DateTime local)
    {
        try
        {
            local = ToLocal(value);
            return true;
        }
        catch (ArgumentOutOfRangeException)
        {
            local = default;
            return false;
        }
    }

    private static DateTime ToLocal(DateTime value) =>
        value.Kind == DateTimeKind.Utc
            ? value.ToLocalTime()
            : DateTime.SpecifyKind(value, DateTimeKind.Local);
}
