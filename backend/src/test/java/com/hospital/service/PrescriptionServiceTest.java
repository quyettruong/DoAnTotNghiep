package com.hospital.service;

import com.hospital.dto.PrescriptionItemRequest;
import com.hospital.dto.PrescriptionRequest;
import com.hospital.entity.DrugInventory;
import com.hospital.entity.Examination;
import com.hospital.entity.Medication;
import com.hospital.exception.BadRequestException;
import com.hospital.repository.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PrescriptionServiceTest {

    @Mock private PrescriptionRepository prescriptionRepository;
    @Mock private PrescriptionItemRepository prescriptionItemRepository;
    @Mock private ExaminationRepository examinationRepository;
    @Mock private MedicationRepository medicationRepository;
    @Mock private DrugInventoryRepository drugInventoryRepository;
    @Mock private PatientRepository patientRepository;
    @Mock private DoctorRepository doctorRepository;
    @Mock private UserRepository userRepository;
    @Mock private BillingService billingService;

    @InjectMocks
    private PrescriptionService prescriptionService;

    @Test
    @DisplayName("1. Chặn bác sĩ kê thuốc khi kho đã hết hàng (tồn = 0)")
    void testCreatePrescription_BlocksOutOfStockMedication() {
        Examination exam = Examination.builder().id(10L).diagnosis("Viêm họng").build();
        Medication med = Medication.builder().id(1L).code("M01").name("Paracetamol 500mg").unit("Viên").active(true).build();

        when(examinationRepository.findById(10L)).thenReturn(Optional.of(exam));
        when(medicationRepository.findById(1L)).thenReturn(Optional.of(med));
        when(drugInventoryRepository.findAvailableByMedicationOrderByExpiry(med)).thenReturn(List.of());

        PrescriptionRequest req = new PrescriptionRequest();
        req.setDiagnosis("Viêm họng");
        PrescriptionItemRequest item = new PrescriptionItemRequest();
        item.setMedicationId(1L);
        item.setQuantity(10);
        req.setItems(List.of(item));

        assertThatThrownBy(() -> prescriptionService.createPrescription(10L, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("HẾT HÀNG");
    }

    @Test
    @DisplayName("2. Chặn bác sĩ kê số lượng vượt quá tồn kho còn hạn")
    void testCreatePrescription_BlocksQuantityExceedingValidStock() {
        Examination exam = Examination.builder().id(10L).diagnosis("Viêm họng").build();
        Medication med = Medication.builder().id(1L).code("M01").name("Paracetamol 500mg").unit("Viên").active(true).build();
        DrugInventory validLot = DrugInventory.builder()
                .id(1L).medication(med).stockQuantity(5).expiryDate(LocalDate.now().plusMonths(6)).build();
        DrugInventory expiredLot = DrugInventory.builder()
                .id(2L).medication(med).stockQuantity(500).expiryDate(LocalDate.now().minusDays(5)).build();

        when(examinationRepository.findById(10L)).thenReturn(Optional.of(exam));
        when(medicationRepository.findById(1L)).thenReturn(Optional.of(med));
        when(drugInventoryRepository.findAvailableByMedicationOrderByExpiry(med)).thenReturn(List.of(validLot, expiredLot));

        PrescriptionRequest req = new PrescriptionRequest();
        req.setDiagnosis("Viêm họng");
        PrescriptionItemRequest item = new PrescriptionItemRequest();
        item.setMedicationId(1L);
        item.setQuantity(12);
        req.setItems(List.of(item));

        assertThatThrownBy(() -> prescriptionService.createPrescription(10L, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Kho chỉ còn 5");
    }

    @Test
    @DisplayName("3. Chặn bác sĩ khác kê đơn trên ca khám của bác sĩ phụ trách")
    void testCreatePrescription_BlocksDifferentDoctor() {
        com.hospital.entity.User ownerUser = com.hospital.entity.User.builder()
                .id(1L).username("doctor1").role(com.hospital.entity.enums.Role.DOCTOR).build();
        com.hospital.entity.Doctor ownerDoc = com.hospital.entity.Doctor.builder()
                .id(1L).user(ownerUser).build();
        com.hospital.entity.User otherUser = com.hospital.entity.User.builder()
                .id(2L).username("doctor2").role(com.hospital.entity.enums.Role.DOCTOR).build();

        Examination exam = Examination.builder().id(11L).doctor(ownerDoc).build();
        when(examinationRepository.findById(11L)).thenReturn(Optional.of(exam));
        when(userRepository.findByUsername("doctor2")).thenReturn(Optional.of(otherUser));

        PrescriptionRequest req = new PrescriptionRequest();
        PrescriptionItemRequest item = new PrescriptionItemRequest();
        item.setMedicationId(1L);
        item.setQuantity(2);
        req.setItems(List.of(item));

        assertThatThrownBy(() -> prescriptionService.createPrescription(11L, req, "doctor2"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("không phải bác sĩ phụ trách");
    }
}
