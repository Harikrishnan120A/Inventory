using System.Data.Common;
using api.Data;
using api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace api.Services;

public sealed class ProductRowLock(AppDbContext dbContext)
{
    public async Task<Product?> LoadForUpdateAsync(int productId, CancellationToken cancellationToken)
    {
        var connection = dbContext.Database.GetDbConnection();
        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT \"Id\" FROM \"Products\" WHERE \"Id\" = @productId FOR UPDATE";
        command.Transaction = dbContext.Database.CurrentTransaction?.GetDbTransaction()
            ?? throw new InvalidOperationException("A database transaction is required before locking a product.");

        DbParameter parameter = command.CreateParameter();
        parameter.ParameterName = "productId";
        parameter.Value = productId;
        command.Parameters.Add(parameter);

        var lockedProductId = await command.ExecuteScalarAsync(cancellationToken);
        return lockedProductId is null
            ? null
            : await dbContext.Products.SingleOrDefaultAsync(product => product.Id == productId, cancellationToken);
    }
}
