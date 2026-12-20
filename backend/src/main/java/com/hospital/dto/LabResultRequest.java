package com.hospital.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LabResultRequest {
    private String resultValue;
    private String resultText;
    @JsonProperty("isAbnormal")
    @JsonAlias({"abnormal"})
    private boolean isAbnormal;
    private String notes;
    private String attachmentUrl;
}
