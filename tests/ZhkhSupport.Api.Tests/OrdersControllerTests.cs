using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using ZhkhSupport.Api.Controllers;
using ZhkhSupport.Api.Data;
using ZhkhSupport.Api.Models;

namespace ZhkhSupport.Api.Tests;

public class OrdersControllerTests
{
    private const string AdminKey = "test-key";

    private static OrdersController CreateController(string? providedKey = null, string configuredKey = AdminKey)
    {
        var settings = new Dictionary<string, string?>
        {
            ["ConnectionStrings:ZHKHSupport"] =
                "Server=localhost;Database=ZHKHSupport;Trusted_Connection=True;TrustServerCertificate=True;",
            ["Admin:Key"] = configuredKey
        };
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
        var controller = new OrdersController(new ZhkhRepository(configuration), configuration)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
        };

        if (providedKey is not null)
        {
            controller.Request.Headers["X-Admin-Key"] = providedKey;
        }

        return controller;
    }

    private static ValidationProblemDetails ValidationProblemOf(ActionResult? result)
    {
        var objectResult = Assert.IsAssignableFrom<ObjectResult>(result);
        Assert.Equal(StatusCodes.Status400BadRequest, objectResult.StatusCode);
        return Assert.IsType<ValidationProblemDetails>(objectResult.Value);
    }

    private static CreateOrderRequest RequestWithInvalidService(
        DateTime? orderDate = null,
        string? clientName = "Иванов Иван",
        string? clientPhone = "+7 (918) 123-45-67",
        string? comment = null) =>
        new(0, clientName, clientPhone, orderDate ?? DateTime.Now.AddDays(1), comment);

    [Fact]
    public async Task Create_WithInvalidFields_ReturnsAllFieldErrors()
    {
        var controller = CreateController();

        var result = await controller.Create(
            new CreateOrderRequest(0, "   ", "123", DateTime.Now.AddDays(-1), new string('a', 501)),
            CancellationToken.None);

        var problem = ValidationProblemOf(result.Result);
        Assert.Equal(
            ["clientName", "clientPhone", "comment", "orderDate", "serviceId"],
            problem.Errors.Keys.OrderBy(key => key).ToArray());
    }

    [Fact]
    public async Task Create_WithPastDate_ReportsOrderDateError()
    {
        var controller = CreateController();

        var result = await controller.Create(RequestWithInvalidService(DateTime.UtcNow.AddDays(-1)), CancellationToken.None);

        var problem = ValidationProblemOf(result.Result);
        Assert.Equal(["Дата и время не могут быть в прошлом."], problem.Errors["orderDate"]);
    }

    [Fact]
    public async Task Create_WithFutureDate_DoesNotReportOrderDateError()
    {
        var controller = CreateController();

        var result = await controller.Create(RequestWithInvalidService(DateTime.UtcNow.AddDays(2)), CancellationToken.None);

        var problem = ValidationProblemOf(result.Result);
        Assert.False(problem.Errors.ContainsKey("orderDate"));
        Assert.False(problem.Errors.ContainsKey("clientName"));
        Assert.False(problem.Errors.ContainsKey("clientPhone"));
        Assert.False(problem.Errors.ContainsKey("comment"));
    }

    [Fact]
    public async Task Create_WithMaxUtcDate_ReportsOrderDateErrorInsteadOfOverflowingSqlDateTime()
    {
        var controller = CreateController();

        var result = await controller.Create(
            RequestWithInvalidService(DateTime.SpecifyKind(DateTime.MaxValue, DateTimeKind.Utc)),
            CancellationToken.None);

        var problem = ValidationProblemOf(result.Result);
        Assert.Equal(["Укажите корректную дату и время."], problem.Errors["orderDate"]);
    }

    [Fact]
    public async Task Create_DoesNotRequireAdminKey()
    {
        var controller = CreateController();

        var result = await controller.Create(RequestWithInvalidService(), CancellationToken.None);

        var problem = ValidationProblemOf(result.Result);
        Assert.Equal(["serviceId"], problem.Errors.Keys.ToArray());
    }

    [Fact]
    public async Task GetOrders_WithoutKey_Returns401()
    {
        var controller = CreateController();

        var result = await controller.GetAll(null, null, CancellationToken.None);

        var objectResult = Assert.IsAssignableFrom<ObjectResult>(result.Result);
        Assert.Equal(StatusCodes.Status401Unauthorized, objectResult.StatusCode);
    }

    [Fact]
    public async Task GetOrders_WithWrongKey_Returns401()
    {
        var controller = CreateController(providedKey: "wrong");

        var result = await controller.GetAll(null, null, CancellationToken.None);

        var objectResult = Assert.IsAssignableFrom<ObjectResult>(result.Result);
        Assert.Equal(StatusCodes.Status401Unauthorized, objectResult.StatusCode);
    }

    [Fact]
    public async Task GetOrders_WithoutConfiguredKey_Returns401EvenWithEmptyHeader()
    {
        var controller = CreateController(providedKey: "", configuredKey: "");

        var result = await controller.GetAll(null, null, CancellationToken.None);

        var objectResult = Assert.IsAssignableFrom<ObjectResult>(result.Result);
        Assert.Equal(StatusCodes.Status401Unauthorized, objectResult.StatusCode);
    }

    [Fact]
    public async Task UpdateStatus_WithoutKey_Returns401()
    {
        var controller = CreateController();

        var result = await controller.UpdateStatus(1, new UpdateStatusRequest(0), CancellationToken.None);

        var objectResult = Assert.IsAssignableFrom<ObjectResult>(result.Result);
        Assert.Equal(StatusCodes.Status401Unauthorized, objectResult.StatusCode);
    }

    [Fact]
    public async Task UpdateStatus_WithKeyAndInvalidStatus_Returns400()
    {
        var controller = CreateController(providedKey: AdminKey);

        var result = await controller.UpdateStatus(1, new UpdateStatusRequest(0), CancellationToken.None);

        var problem = ValidationProblemOf(result.Result);
        Assert.Equal(["statusId"], problem.Errors.Keys.ToArray());
    }

    [Fact]
    public async Task Delete_WithoutKey_Returns401()
    {
        var controller = CreateController();

        var result = await controller.Delete(1, CancellationToken.None);

        var objectResult = Assert.IsAssignableFrom<ObjectResult>(result);
        Assert.Equal(StatusCodes.Status401Unauthorized, objectResult.StatusCode);
    }
}
