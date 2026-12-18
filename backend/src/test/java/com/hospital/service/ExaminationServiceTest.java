package com.hospital.service;

import com.hospital.dto.ExaminationUpdateRequest;
import com.hospital.entity.Doctor;
import com.hospital.entity.Examination;
import com.hospital.entity.User;
import com.hospital.entity.enums.Role;
import com.hospital.exception.BadRequestException;
import com.hospital.repository.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ExaminationServiceTest {

    @Mock private ExaminationRepository examinationRepository;
    @Mock private QueueTicketRepository queueTicketRepository;
    @Mock private DoctorRepository doctorRepository;
    @Mock private UserRepository userRepository;
    @Mock private PatientRepository patientRepository;
    @Mock private LabOrderRepository labOrderRepository;
    @Mock private PrescriptionRepository prescriptionRepository;
    @Mock private BillingService billingService;
    @Mock private AppointmentRepository appointmentRepository;
    @Mock private InvoiceRepository invoiceRepository;

    @InjectMocks
    private ExaminationService examinationService;

    @Test
    @DisplayName("1. Chặn bác sĩ khác sửa bệnh án của bác sĩ phụ trách")
    void testUpdateExamination_BlocksOtherDoctor() {
        User owner = User.builder().id(10L).username("doctor1").role(Role.DOCTOR).build();
        Doctor ownerDoc = Doctor.builder().id(1L).user(owner).build();
        User intruder = User.builder().id(20L).username("doctor2").role(Role.DOCTOR).build();
        Examination exam = Examination.builder().id(100L).doctor(ownerDoc).build();

        when(examinationRepository.findById(100L)).thenReturn(Optional.of(exam));
        when(userRepository.findByUsername("doctor2")).thenReturn(Optional.of(intruder));

        ExaminationUpdateRequest req = new ExaminationUpdateRequest();
        req.setDiagnosis("Ghi đè trái phép");

        assertThatThrownBy(() -> examinationService.updateExamination(100L, req, "doctor2"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("không phải bác sĩ phụ trách");
    }

    @Test
    @DisplayName("2. Chặn bác sĩ khác bấm hoàn thành ca khám của bác sĩ phụ trách")
    void testCompleteExamination_BlocksOtherDoctor() {
        User owner = User.builder().id(10L).username("doctor1").role(Role.DOCTOR).build();
        Doctor ownerDoc = Doctor.builder().id(1L).user(owner).build();
        User intruder = User.builder().id(20L).username("doctor2").role(Role.DOCTOR).build();
        Examination exam = Examination.builder().id(101L).doctor(ownerDoc).build();

        when(examinationRepository.findById(101L)).thenReturn(Optional.of(exam));
        when(userRepository.findByUsername("doctor2")).thenReturn(Optional.of(intruder));

        assertThatThrownBy(() -> examinationService.completeExamination(101L, "doctor2"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("không phải bác sĩ phụ trách");
    }
}
