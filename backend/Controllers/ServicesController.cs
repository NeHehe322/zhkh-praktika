using Microsoft.AspNetCore.Mvc;
using ZhkhSupport.Api.Data;
using ZhkhSupport.Api.Models;

namespace ZhkhSupport.Api.Controllers;

[ApiController]
[Route("api/services")]
public sealed class ServicesController : ControllerBase
{
    private readonly ZhkhRepository _repository;

    public ServicesController(ZhkhRepository repository) => _repository = repository;

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<Service>>> GetAll(CancellationToken cancellationToken)
    {
        var services = await _repository.GetServicesAsync(cancellationToken);
        return Ok(services);
    }
}
