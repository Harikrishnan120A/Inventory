namespace api.DTOs;

public sealed record SaleResponseDto(
    int Id,
    int ProductId,
    int Quantity,
    decimal UnitPrice,
    string? Customer,
    DateTime SaleDate,
    SaleProductDto Product);

public sealed record SaleProductDto(
    int Id,
    string Name,
    decimal Price,
    int Stock);
