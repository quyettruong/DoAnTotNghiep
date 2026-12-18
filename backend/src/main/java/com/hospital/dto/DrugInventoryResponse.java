package com.hospital.dto;

import lombok.Data;

import java.time.LocalDate;

@Data
public class DrugInventoryResponse {
    private Long id;
    private Long medicationId;
    private String medicationName;
    private String genericName;
    private String dosageForm;
    private String strength;
    private String lotNumber;
    private LocalDate expiryDate;
    private Integer stockQuantity;
    private Integer reorderLevel;
    private Boolean isOutOfStock;   // stockQuantity <= 0
    private Boolean isLowStock;     // 0 < stockQuantity <= reorderLevel
    private Boolean isExpired;      // expiryDate < today
    private Boolean isExpiringSoon; // expiryDate within 30 days (not yet expired)
    private Double costPrice;
    private Double sellingPrice;
}
