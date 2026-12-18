package com.hospital.dto;

import com.hospital.entity.enums.PaymentMethod;
import jakarta.validation.constraints.Positive;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentRequest {
    @Positive(message = "Số tiền thanh toán phải lớn hơn 0")
    private Double amount;
    private PaymentMethod paymentMethod;
    private String notes;
}
