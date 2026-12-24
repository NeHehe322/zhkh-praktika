using Microsoft.AspNetCore.Mvc;
using ZhkhSupport.Api.Data;
using ZhkhSupport.Api.Models;

namespace ZhkhSupport.Api.Controllers;

[ApiController]
[Route("api/categories")]
public sealed class CategoriesController : ControllerBase
{
    private readonly ZhkhRepository _repository;

    public CategoriesController(ZhkhRepository repository) => _repository = repository;

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<Category>>> GetAll(CancellationToken cancellationToken)
    {
        var categories = await _repository.GetCategoriesAsync(cancellationToken);
        return Ok(categories);
    }
}
