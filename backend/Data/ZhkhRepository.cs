using System.Data;
using Microsoft.Data.SqlClient;
using ZhkhSupport.Api.Models;

namespace ZhkhSupport.Api.Data;

public sealed class ZhkhRepository
{
    private const string OrderSelect = """
        SELECT o.OrderID,
               s.Title,
               st.StatusName,
               o.ClientName,
               o.ClientPhone,
               o.OrderDate,
               o.Comment,
               o.CreatedAt
        FROM dbo.Orders AS o
            INNER JOIN dbo.Services AS s  ON o.ServiceID = s.ServiceID
            INNER JOIN dbo.Statuses AS st ON o.StatusID  = st.StatusID
        """;

    private readonly string _connectionString;

    public ZhkhRepository(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("ZHKHSupport")
            ?? throw new InvalidOperationException(
                "Connection string 'ZHKHSupport' is not configured.");
    }

    public Task<IReadOnlyList<Category>> GetCategoriesAsync(CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT CategoryID, CategoryName
            FROM dbo.Categories
            ORDER BY CategoryName;
            """;

        return QueryAsync(sql, ReadCategory, cancellationToken);
    }

    public Task<IReadOnlyList<Status>> GetStatusesAsync(CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT StatusID, StatusName
            FROM dbo.Statuses
            ORDER BY StatusID;
            """;

        return QueryAsync(sql, ReadStatus, cancellationToken);
    }

    public Task<IReadOnlyList<Service>> GetServicesAsync(CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT s.ServiceID, s.CategoryID, s.Title, s.Description, s.Price, s.ImageURL
            FROM dbo.Services AS s
            ORDER BY s.ServiceID;
            """;

        return QueryAsync(sql, ReadService, cancellationToken);
    }

    public Task<IReadOnlyList<Order>> GetOrdersAsync(
        int take,
        int skip,
        CancellationToken cancellationToken)
    {
        var sql = OrderSelect + """

            ORDER BY o.CreatedAt DESC, o.OrderID DESC
            OFFSET @Skip ROWS FETCH NEXT @Take ROWS ONLY;
            """;

        return QueryAsync(
            sql,
            ReadOrder,
            cancellationToken,
            command =>
            {
                command.Parameters.Add("@Skip", SqlDbType.Int).Value = skip;
                command.Parameters.Add("@Take", SqlDbType.Int).Value = take;
            });
    }

    public async Task<Order?> GetOrderByIdAsync(int orderId, CancellationToken cancellationToken)
    {
        var sql = OrderSelect + """

            WHERE o.OrderID = @OrderID;
            """;

        var orders = await QueryAsync(
            sql,
            ReadOrder,
            cancellationToken,
            command => command.Parameters.Add("@OrderID", SqlDbType.Int).Value = orderId);

        return orders.Count == 0 ? null : orders[0];
    }

    public async Task<Order> CreateOrderAsync(
        CreateOrderRequest request,
        CancellationToken cancellationToken)
    {
        const string sql = """
            INSERT INTO dbo.Orders (ServiceID, ClientName, ClientPhone, OrderDate, Comment)
            OUTPUT INSERTED.OrderID
            VALUES (@ServiceID, @ClientName, @ClientPhone, @OrderDate, @Comment);
            """;

        await using var connection = await OpenConnectionAsync(cancellationToken);
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.Add("@ServiceID", SqlDbType.Int).Value = request.ServiceId;
        command.Parameters.Add("@ClientName", SqlDbType.NVarChar, 100).Value = request.ClientName;
        command.Parameters.Add("@ClientPhone", SqlDbType.VarChar, 20).Value = request.ClientPhone;
        command.Parameters.Add("@OrderDate", SqlDbType.DateTime).Value = request.OrderDate;
        command.Parameters.Add("@Comment", SqlDbType.NVarChar, 500).Value =
            (object?)request.Comment ?? DBNull.Value;

        var orderId = (int)(await command.ExecuteScalarAsync(cancellationToken))!;
        return (await GetOrderByIdAsync(orderId, cancellationToken))!;
    }

    public async Task<Order?> UpdateStatusAsync(
        int orderId,
        int statusId,
        CancellationToken cancellationToken)
    {
        const string sql = """
            UPDATE dbo.Orders
            SET StatusID = @StatusID
            WHERE OrderID = @OrderID;
            """;

        var affected = await ExecuteAsync(
            sql,
            command =>
            {
                command.Parameters.Add("@StatusID", SqlDbType.Int).Value = statusId;
                command.Parameters.Add("@OrderID", SqlDbType.Int).Value = orderId;
            },
            cancellationToken);

        return affected == 0 ? null : await GetOrderByIdAsync(orderId, cancellationToken);
    }

    public async Task<bool> DeleteOrderAsync(int orderId, CancellationToken cancellationToken)
    {
        const string sql = "DELETE FROM dbo.Orders WHERE OrderID = @OrderID;";

        var affected = await ExecuteAsync(
            sql,
            command => command.Parameters.Add("@OrderID", SqlDbType.Int).Value = orderId,
            cancellationToken);

        return affected > 0;
    }

    public Task<bool> ServiceExistsAsync(int serviceId, CancellationToken cancellationToken) =>
        ExistsAsync("SELECT COUNT(*) FROM dbo.Services WHERE ServiceID = @Id;", serviceId, cancellationToken);

    public Task<bool> StatusExistsAsync(int statusId, CancellationToken cancellationToken) =>
        ExistsAsync("SELECT COUNT(*) FROM dbo.Statuses WHERE StatusID = @Id;", statusId, cancellationToken);

    private async Task<bool> ExistsAsync(string sql, int id, CancellationToken cancellationToken)
    {
        await using var connection = await OpenConnectionAsync(cancellationToken);
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.Add("@Id", SqlDbType.Int).Value = id;

        var count = (int)(await command.ExecuteScalarAsync(cancellationToken))!;
        return count > 0;
    }

    private async Task<IReadOnlyList<T>> QueryAsync<T>(
        string sql,
        Func<SqlDataReader, T> map,
        CancellationToken cancellationToken,
        Action<SqlCommand>? configure = null)
    {
        await using var connection = await OpenConnectionAsync(cancellationToken);
        await using var command = new SqlCommand(sql, connection);
        configure?.Invoke(command);

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var items = new List<T>();
        while (await reader.ReadAsync(cancellationToken))
        {
            items.Add(map(reader));
        }

        return items;
    }

    private async Task<int> ExecuteAsync(
        string sql,
        Action<SqlCommand> configure,
        CancellationToken cancellationToken)
    {
        await using var connection = await OpenConnectionAsync(cancellationToken);
        await using var command = new SqlCommand(sql, connection);
        configure(command);

        return await command.ExecuteNonQueryAsync(cancellationToken);
    }

    private async Task<SqlConnection> OpenConnectionAsync(CancellationToken cancellationToken)
    {
        var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        return connection;
    }

    private static Category ReadCategory(SqlDataReader reader) =>
        new(reader.GetInt32(0), reader.GetString(1));

    private static Status ReadStatus(SqlDataReader reader) =>
        new(reader.GetInt32(0), reader.GetString(1));

    private static Service ReadService(SqlDataReader reader) => new(
        reader.GetInt32(0),
        reader.GetInt32(1),
        reader.GetString(2),
        reader.IsDBNull(3) ? null : reader.GetString(3),
        reader.GetDecimal(4),
        reader.IsDBNull(5) ? null : reader.GetString(5));

    private static Order ReadOrder(SqlDataReader reader) => new(
        reader.GetInt32(0),
        reader.GetString(1),
        reader.GetString(2),
        reader.GetString(3),
        reader.GetString(4),
        reader.GetDateTime(5),
        reader.IsDBNull(6) ? null : reader.GetString(6),
        reader.GetDateTime(7));
}
