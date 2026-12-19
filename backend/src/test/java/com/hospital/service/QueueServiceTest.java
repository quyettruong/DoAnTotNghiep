package com.hospital.service;

import com.hospital.dto.QueueTicketResponse;
import com.hospital.dto.WalkInCheckInRequest;
import com.hospital.entity.*;
import com.hospital.entity.enums.AppointmentStatus;
import com.hospital.entity.enums.QueueStatus;
import com.hospital.exception.BadRequestException;
import com.hospital.repository.*;
import com.hospital.websocket.QueueWebSocketController;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class QueueServiceTest {

    @Mock private AppointmentRepository appointmentRepository;
    @Mock private CheckInRepository checkInRepository;
    @Mock private QueueTicketRepository queueTicketRepository;
    @Mock private RoomRepository roomRepository;
    @Mock private DoctorRepository doctorRepository;
    @Mock private UserRepository userRepository;
    @Mock private ExaminationRepository examinationRepository;
    @Mock private QueueWebSocketController webSocketController;
    @Mock private QueuePriorityService queuePriorityService;
    @Mock private PatientRepository patientRepository;
    @Mock private BillingService billingService;

    @InjectMocks
    private QueueService queueService;

    private User doctorUser;
    private Department deptNoi;
    private Department deptDa;
    private Doctor doctorNoi;
    private Room roomNoi;
    private Room roomDa;

    @BeforeEach
    void setUp() {
        deptNoi = Department.builder().id(1L).code("NOI").name("Nội tổng quát").build();
        deptDa = Department.builder().id(6L).code("DA").name("Da liễu").build();
        doctorUser = User.builder().id(10L).username("doctor1").fullName("BS. Nguyễn Văn An").build();
        doctorNoi = Doctor.builder().id(100L).user(doctorUser).department(deptNoi).build();
        roomNoi = Room.builder().id(1L).name("R101").department(deptNoi).build();
        roomDa = Room.builder().id(6L).name("R601").department(deptDa).build();
        queueService.setQueueMode("PRIORITY");
    }

    @Test
    @DisplayName("1. Khi điểm ưu tiên bằng nhau, callNext gọi bệnh nhân đến sớm hơn (không bị lỗi so nano giây)")
    void testCallNext_TieBreaksByFullCreatedAtTimestamp() {
        QueueTicket olderTicket = QueueTicket.builder()
                .id(1L)
                .queueNumber("A001")
                .room(roomNoi)
                .doctor(doctorNoi)
                .status(QueueStatus.WAITING)
                .priorityScore(36)
                .createdAt(LocalDateTime.of(2026, 12, 19, 8, 0, 0, 900_000_000))
                .build();
        QueueTicket newerTicket = QueueTicket.builder()
                .id(2L)
                .queueNumber("A002")
                .room(roomNoi)
                .doctor(doctorNoi)
                .status(QueueStatus.WAITING)
                .priorityScore(36)
                .createdAt(LocalDateTime.of(2026, 12, 19, 9, 30, 0, 100_000_000))
                .build();

        when(userRepository.findByUsername("doctor1")).thenReturn(Optional.of(doctorUser));
        when(doctorRepository.findByUser(doctorUser)).thenReturn(Optional.of(doctorNoi));
        when(queueTicketRepository.findByQueueDateAndDoctorAndStatusInOrderByCreatedAtAsc(
                any(LocalDate.class), eq(doctorNoi), any())).thenReturn(List.of(olderTicket, newerTicket));
        when(queuePriorityService.calculatePriorityScore(any(QueueTicket.class))).thenReturn(36);
        when(queueTicketRepository.save(any(QueueTicket.class))).thenAnswer(inv -> inv.getArgument(0));

        QueueTicketResponse called = queueService.callNext("doctor1");

        assertThat(called.getQueueNumber()).isEqualTo("A001");
        assertThat(called.getStatus()).isEqualTo(QueueStatus.CALLED);
    }

    @Test
    @DisplayName("2. Bác sĩ khoa Nội không gọi nhầm phiếu chưa phân công của khoa Da liễu")
    void testCallNext_DoesNotStealUnassignedTicketsFromOtherDepartment() {
        QueueTicket otherDeptTicket = QueueTicket.builder()
                .id(9L)
                .queueNumber("W001")
                .room(roomDa)
                .doctor(null)
                .status(QueueStatus.WAITING)
                .createdAt(LocalDateTime.now())
                .build();

        when(userRepository.findByUsername("doctor1")).thenReturn(Optional.of(doctorUser));
        when(doctorRepository.findByUser(doctorUser)).thenReturn(Optional.of(doctorNoi));
        when(queueTicketRepository.findByQueueDateAndDoctorAndStatusInOrderByCreatedAtAsc(
                any(LocalDate.class), eq(doctorNoi), any())).thenReturn(List.of());
        when(queueTicketRepository.findUnassignedWaitingTickets(any(LocalDate.class), eq(QueueStatus.WAITING)))
                .thenReturn(List.of(otherDeptTicket));

        assertThatThrownBy(() -> queueService.callNext("doctor1"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("No waiting tickets");
    }

    @Test
    @DisplayName("3. Check-in vãng lai đánh dấu lịch hẹn tổng hợp ở trạng thái CHECKED_IN và tránh trùng số thứ tự")
    void testCheckInWalkIn_MarksAppointmentCheckedInAndAvoidsDuplicateNumber() {
        User patUser = User.builder().id(50L).username("patient1").fullName("Lê Thị Mai").build();
        Patient patient = Patient.builder().id(5L).patientCode("BN000001").user(patUser).build();

        QueueTicket existingTicket = QueueTicket.builder()
                .id(10L).queueNumber("W005").room(roomNoi).status(QueueStatus.COMPLETED).build();

        WalkInCheckInRequest req = new WalkInCheckInRequest();
        req.setRoomId(1L);
        req.setPatientUserId(50L);
        req.setDoctorId(100L);
        req.setUrgencyLevel(2);

        when(roomRepository.findById(1L)).thenReturn(Optional.of(roomNoi));
        when(userRepository.findById(50L)).thenReturn(Optional.of(patUser));
        when(patientRepository.findByUser(patUser)).thenReturn(Optional.of(patient));
        when(doctorRepository.findById(100L)).thenReturn(Optional.of(doctorNoi));
        when(queueTicketRepository.findByQueueDateAndRoomOrderByCreatedAtAsc(any(LocalDate.class), eq(roomNoi)))
                .thenReturn(List.of(existingTicket));
        when(queueTicketRepository.countByQueueDateAndRoom(any(LocalDate.class), eq(roomNoi))).thenReturn(1);
        when(appointmentRepository.save(any(Appointment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(checkInRepository.save(any(CheckIn.class))).thenAnswer(inv -> inv.getArgument(0));
        when(queueTicketRepository.save(any(QueueTicket.class))).thenAnswer(inv -> inv.getArgument(0));
        when(queuePriorityService.calculatePriorityScore(any(QueueTicket.class))).thenReturn(6);

        QueueTicketResponse res = queueService.checkInWalkIn(req);

        ArgumentCaptor<Appointment> apptCaptor = ArgumentCaptor.forClass(Appointment.class);
        verify(appointmentRepository).save(apptCaptor.capture());
        assertThat(apptCaptor.getValue().getStatus()).isEqualTo(AppointmentStatus.CHECKED_IN);
        assertThat(res.getQueueNumber()).isEqualTo("W006");
    }
}
