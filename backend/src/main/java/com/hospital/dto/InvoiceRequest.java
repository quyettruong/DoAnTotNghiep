package com.hospital.dto;

import jakarta.validation.constraints.PositiveOrZero;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvoiceRequest {
    private Long patientId;
    private String patientCode;
    private String patientName;
    private String patientPhone;
    private Long appointmentId;
    private Long examinationId;
    @PositiveOrZero(message = "Phí khám không được âm")
    private Double consultationFee;
    @PositiveOrZero(message = "Phí xét nghiệm không được âm")
    private Double labFee;
    @PositiveOrZero(message = "Phí thuốc không được âm")
    private Double medicationFee;
    @PositiveOrZero(message = "Số tiền giảm trừ không được âm")
    private Double discountAmount;
    private String notes;
}
