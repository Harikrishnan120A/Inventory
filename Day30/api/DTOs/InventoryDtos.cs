namespace api.DTOs;

/// <summary>Current inventory for a product.</summary>
public sealed record InventoryProductDto(int ProductId, string ProductName, int CurrentStock);

/// <summary>Purchase totals grouped by product.</summary>
public sealed record PurchaseSummaryDto(
    int ProductId,
    string ProductName,
    long TotalQuantity,
    decimal TotalAmount);

/// <summary>Sales totals grouped by product.</summary>
public sealed record SalesSummaryDto(
    int ProductId,
    string ProductName,
    long TotalQuantity,
    decimal TotalAmount);
