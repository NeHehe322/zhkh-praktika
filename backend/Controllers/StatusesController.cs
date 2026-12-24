using Microsoft.AspNetCore.Mvc;
using ZhkhSupport.Api.Data;
using ZhkhSupport.Api.Models;

namespace ZhkhSupport.Api.Controllers;

[ApiController]
[Route("api/statuses")]
public sealed class StatusesController : ControllerBase
{
    private readonly ZhkhRepository _repository;

    public StatusesController(ZhkhRepository repository) => _repository = repository;

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<Status>>> GetAll(CancellationToken cancellationToken)
    {
        var statuses = await _repository.GetStatusesAsync(cancellationToken);
        return Ok(statuses);
    }
}
