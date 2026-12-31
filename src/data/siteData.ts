export type Lang = 'VI' | 'EN';
export type RoutePath =
  | '/corporate'
  | '/tech'
  | '/roadmap'
  | '/about'
  | '/os'
  | '/academy'
  | '/partner'
  | '/admin'
  | '/builder'
  | '/page';

export const CORPORATE_FAQS = [
  {
    id: '01',
    category: 'DePIN & Nodes',
    q: 'Mạng lưới 8,200+ Edge Nodes của ThienPhong Tech vận hành như thế nào?',
    a: 'Hệ thống phân tán gồm 60 cụm đối tác công nghiệp kết nối qua 2 trung tâm điều phối Active-Active tại Khu CNC Hòa Lạc (Hà Nội - 4,100 Nodes) và Khu CNC Đà Nẵng (4,100 Nodes), duy trì SLA Uptime 99.98% và độ trễ M2M dưới 15ms.',
  },
  {
    id: '02',
    category: 'Blockchain & ZKP',
    q: 'Cơ chế ZKP Purge-by-Default bảo vệ dữ liệu cảm biến ra sao?',
    a: 'Dữ liệu thô từ LiDAR/Camera/Radar được xử lý hoàn toàn trong vùng nhớ phần cứng TEE (Secure Enclave EAL5+/EAL6+). Sau khi sinh bằng chứng Groth16 (128 Bytes) gửi lên Substrate L1, toàn bộ SRAM khả biến bị ghi đè 0x00 tức thì (0.00 Bytes raw data lưu trữ).',
  },
  {
    id: '03',
    category: 'RobotOS & AI',
    q: 'DePAI RobotOS v5.0 khác gì so với ROS 2 tiêu chuẩn?',
    a: 'RobotOS v5.0 chạy trên nhân Linux RT-PREEMPT xác định với độ trễ ngắt < 18 µs, tích hợp sẵn kiến trúc Zero-Malloc (O(1) Real-Time Guarantee), bus công nghiệp CAN-FD, SLAM & Pure Pursuit tối ưu cho NPU biên và ví ký quỹ M2M Escrow tự trị.',
  },
  {
    id: '04',
    category: 'Blockchain & ZKP',
    q: 'Tại sao ThienPhong Tech chọn peaq Layer-1 Substrate và W3C Machine DID?',
    a: 'peaq L1 được thiết kế chuyên biệt cho nền kinh tế máy móc (Economy of Things), hỗ trợ chuẩn định danh W3C Machine DID gốc, thông lượng 10,000+ giao dịch M2M/giây, finality 6.0 giây và cầu nối đa chuỗi LayerZero v2 sang Base L2.',
  },
  {
    id: '05',
    category: 'DePIN & Nodes',
    q: 'Mô hình chia sẻ doanh thu M2M ($2.42M+) hoạt động như thế nào?',
    a: 'Mỗi tác vụ vật lý (pha chế Barista, vận chuyển AMR kho, tuần tra, chăm sóc CareBot) được xác minh qua PoPW (Proof of Physical Work) và thanh toán tự động bằng USDC/PEAQ thông qua hợp đồng thông minh M2M Escrow.',
  },
  {
    id: '06',
    category: 'RobotOS & AI',
    q: 'Phần cứng nào tương thích với DePAI RobotOS và SDK?',
    a: 'Hỗ trợ đầy đủ các dòng SoC/MCU công nghiệp: NVIDIA Jetson Orin Nano, STM32MP157C, NXP i.MX 8M Plus, Allwinner H616, ESP32-S3 kết hợp chip bảo mật phần cứng ATECC608A hoặc Infineon OPTIGA Trust M.',
  },
  {
    id: '07',
    category: 'Hợp Tác',
    q: 'Làm thế nào để trở thành Đối Tác Cụm Node hoặc đào tạo đội ngũ kỹ sư?',
    a: 'Doanh nghiệp có thể đăng ký qua Cổng Đối Tác Node (#/partner) để triển khai cụm phần cứng DePIN, hoặc tham gia chương trình đào tạo 108 bài thực chiến tại Học viện DePAI Master Academy (#/academy).',
  },
];

export const TECH_LAYERS = [
  {
    id: 'L1',
    title: 'Tầng 1: RobotOS & Phần Cứng',
    badge: 'RT-PREEMPT < 18 µs',
    desc: 'Nhân thời gian thực xác định không cấp phát động (Zero-Malloc), điều khiển trực tiếp động cơ servo qua CAN-FD 5Mbps và giao tiếp XRCE-DDS.',
    specs: [
      'Secure Enclave EAL6+ (ATECC608A / OPTIGA Trust M)',
      'SoC: Jetson Orin Nano, STM32MP157C, NXP i.MX 8M Plus, Allwinner H616',
      'Deterministic Interrupt Jitter < 5.2 µs',
      'O(1) Static Ring Buffer & Lock-free IPC',
    ],
  },
  {
    id: 'L2',
    title: 'Tầng 2: Edge NPU AI & VLA INT4',
    badge: '4.21 ms Inference',
    desc: 'Chạy mô hình Vision-Language-Action (VLA) lượng tử hóa INT4 ngay trên NPU biên, đảm bảo robot tự hành hoạt động ngay cả khi mất kết nối Internet.',
    specs: [
      '24.8 MB Raw Sensor Frame -> 4.21 ms Edge Inference',
      '2D/3D LiDAR SLAM + Pure Pursuit Path Tracking',
      'Local Safety Supervisor (ISO 10218 / ISO 13849)',
      'Hardware-isolated Tensor Arena trong TEE',
    ],
  },
  {
    id: 'L3',
    title: 'Tầng 3: ZKP Prover & Purge-by-Default',
    badge: 'Groth16 · 128 Bytes',
    desc: 'Chứng minh tính hợp lệ của hành động vật lý và tuân thủ an toàn bằng mạch Circom 2.1 / SnarkJS mà không tiết lộ dữ liệu nhạy cảm.',
    specs: [
      'Đường cong BN254 · Groth16 / PLONK Proof 128 Bytes',
      'Volatile SRAM Zeroization (0x2000_0000 -> 0x00)',
      '0.00 Bytes Raw Sensor Data lưu trữ vĩnh viễn',
      'SGX / ARM TrustZone Remote Attestation',
    ],
  },
  {
    id: 'L4',
    title: 'Tầng 4: On-Chain Settlement (peaq L1)',
    badge: '10,000+ TPS · 6.0s Finality',
    desc: 'Định danh máy móc chuẩn W3C Machine DID, xác minh Proof of Physical Work (PoPW) và thanh toán vi mô M2M đa chuỗi qua LayerZero v2 + Base L2.',
    specs: [
      'W3C DID Specification (did:peaq:5GrwvaEF...)',
      'Phí gas tối ưu: ~14,280 peaq gas / proof',
      'LayerZero V2 DVN Cross-Chain Escrow Vault',
      'Merkle State Root Verification tự động mỗi epoch',
    ],
  },
];

export const CODE_SNIPPETS: Record<string, { label: string; lang: string; code: string }> = {
  rust: {
    label: 'Rust no_std (RobotOS Kernel)',
    lang: 'rust',
    code: `#![no_std]
use core::ptr::write_volatile;
use depai_hal::{CanFdFrame, SecureEnclave, SramRegion};

/// O(1) Zero-Malloc Purge-by-Default Guard
pub fn execute_and_purge(sram: &mut SramRegion<64>, enclave: &SecureEnclave) -> [u8; 32] {
    let commitment = enclave.poseidon_hash(sram.as_bytes());
    // Mandatory volatile memory zeroization (prevents compiler DCE)
    for byte in sram.as_mut_bytes().iter_mut() {
        unsafe { write_volatile(byte, 0x00); }
    }
    core::sync::atomic::compiler_fence(core::sync::atomic::Ordering::SeqCst);
    commitment
}`,
  },
  circom: {
    label: 'Circom 2.1 (ZKP Safety Circuit)',
    lang: 'circom',
    code: `pragma circom 2.1.6;
include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/comparators.circom";

template RobotSafetyProof() {
    signal input lidarMinDistMm;   // Private sensor reading
    signal input torqueNm;         // Private actuator torque
    signal input maxSafeTorque;    // Public safety bound
    signal output proofHash;

    component distCheck = GreaterEqThan(16);
    distCheck.in[0] <== lidarMinDistMm;
    distCheck.in[1] <== 350; // >= 350mm clearance
    distCheck.out === 1;

    component tqCheck = LessEqThan(16);
    tqCheck.in[0] <== torqueNm;
    tqCheck.in[1] <== maxSafeTorque;
    tqCheck.out === 1;

    component hasher = Poseidon(2);
    hasher.inputs[0] <== lidarMinDistMm;
    hasher.inputs[1] <== torqueNm;
    proofHash <== hasher.out;
}
component main {public [maxSafeTorque]} = RobotSafetyProof();`,
  },
  substrate: {
    label: 'Substrate Pallet (L1 Settlement)',
    lang: 'rust',
    code: `#[pallet::call_index(0)]
#[pallet::weight(14_280)]
pub fn settle_popw_task(
    origin: OriginFor<T>,
    machine_did: MachineDid,
    groth16_proof: BoundedVec<u8, ConstU32<128>>,
    payout_usdc: BalanceOf<T>,
) -> DispatchResult {
    let who = ensure_signed(origin)?;
    ensure!(Self::verify_bn254(&groth16_proof), Error::<T>::InvalidZkpProof);
    EscrowVault::<T>::release_m2m(&machine_did, &who, payout_usdc)?;
    Self::deposit_event(Event::PhysicalWorkSettled { machine_did, payout_usdc });
    Ok(())
}`,
  },
};

export const ROADMAP_PHASES = [
  {
    phase: 'PHASE 01',
    period: 'Q1 – Q4 / 2024',
    title: 'Genesis L1 & RobotOS Core',
    status: 'done',
    pillar: 'RobotOS & Kernel',
    kpi: 'Jitter < 18 µs · 1,200 Nodes',
    tags: ['Linux RT-PREEMPT', 'CAN-FD', 'Rust no_std', 'W3C DID'],
    deliverables: [
      'Hoàn thiện nhân RobotOS v3.0 không cấp phát động (Zero-Malloc)',
      'Tích hợp chuẩn định danh máy móc W3C Machine DID trên peaq Testnet',
      'Vận hành cụm thử nghiệm đầu tiên tại Khu CNC Hòa Lạc',
    ],
  },
  {
    phase: 'PHASE 02',
    period: 'Q1 – Q4 / 2025',
    title: 'Mở Rộng 8,200+ Edge Nodes & ZKP',
    status: 'done',
    pillar: 'DePIN & ZKP',
    kpi: '8,200+ Nodes · 60 Cụm Đối Tác',
    tags: ['Groth16', 'Circom 2.1', 'TEE EAL6+', 'Active-Active'],
    deliverables: [
      'Khánh thành Trung tâm R&D & Robotics Đà Nẵng (4,100 Nodes)',
      'Triển khai cơ chế Purge-by-Default xóa sạch SRAM sau mỗi chu kỳ suy luận',
      'Đạt doanh thu mạng lưới M2M $2.42M+ với SLA Uptime 99.98%',
    ],
  },
  {
    phase: 'PHASE 03',
    period: 'Q1 – Q4 / 2026',
    title: 'RobotOS v5.0 & Master Academy 108',
    status: 'in_progress',
    pillar: 'AI & EdTech',
    kpi: '70% Hoàn Thiện · 11 Virtual Labs',
    tags: ['VLA INT4', 'WebGL 2.0 Twin', 'LayerZero V2', 'WASM Sandbox'],
    deliverables: [
      'Ra mắt không gian điều khiển RobotOS 3D LIVE tích hợp AI Oracle',
      'Mở cổng Học viện DePAI Master Academy với 108 bài giảng thực chiến & SBT NFT',
      'Cầu nối đa chuỗi M2M peaq L1 <-> Base L2 Escrow Vault',
    ],
  },
  {
    phase: 'PHASE 04',
    period: '2027 – 2028',
    title: 'Liên Minh Physical AI Đông Nam Á',
    status: 'planned',
    pillar: 'Global Scale',
    kpi: '100,000+ Nodes · 5 Quốc Gia',
    tags: ['Swarm SLAM', 'Cross-Border M2M', 'ISO Safety ZKP'],
    deliverables: [
      'Mở rộng mạng lưới 100,000+ robot tự hành AMR, Barista & CareBot',
      'Chuẩn hóa chứng chỉ an toàn ZKP tự động cho nhà máy thông minh',
    ],
  },
  {
    phase: 'PHASE 05',
    period: '2029 – 2030+',
    title: 'Hạ Tầng 1,000,000 Autonomous Nodes',
    status: 'planned',
    pillar: 'Global Scale',
    kpi: '1,000,000 Nodes · 10,000+ Kỹ Sư',
    tags: ['Autonomous Economy', 'DePAI L1 Sharding', 'AGI Robotics'],
    deliverables: [
      'Đạt cột mốc 1 triệu Edge Nodes tự trị kết nối nền kinh tế máy móc toàn cầu',
      'Đào tạo trên 10,000 kỹ sư Physical AI & Robotics đạt chuẩn quốc tế',
    ],
  },
];

export const ACADEMY_TIERS = [
  {
    tier: 'Tier 0',
    title: 'Nhập Môn Hệ Thống Nhúng & Toán Robotics',
    count: 12,
    stage: 'Tháng 1–2',
    lessons: [
      { id: 1, title: 'Kiến trúc máy tính, Bộ nhớ Stack/Heap & Bitwise trong C++', tech: 'C++', status: 'done' },
      { id: 2, title: 'Đại số tuyến tính 3D, Ma trận xoay & Quaternion', tech: 'Python', status: 'done' },
      { id: 3, title: 'Cài đặt Toolchain Cross-Compile ARM Cortex-M & Linux RT', tech: 'C++', status: 'in_progress' },
      { id: 4, title: 'Giao thức truyền thông UART, SPI, I2C & Logic Analyzer', tech: 'C++', status: 'locked' },
    ],
  },
  {
    tier: 'Tier 1',
    title: 'Lập Trình Hệ Thống C++ / Rust no_std & RTOS',
    count: 16,
    stage: 'Tháng 3–5',
    lessons: [
      { id: 13, title: 'Zero-Malloc Design Pattern & Static Ring Buffer O(1)', tech: 'C++', status: 'in_progress' },
      { id: 14, title: 'Rust no_std cho vi điều khiển & Memory Safety tuyệt đối', tech: 'Rust', status: 'locked' },
      { id: 15, title: 'Cấu hình Linux RT-PREEMPT & đo Jitter dưới 18 µs', tech: 'C++', status: 'locked' },
    ],
  },
  {
    tier: 'Tier 2',
    title: 'ROS 2, CAN-FD, Động Học & SLAM 2D/3D',
    count: 28,
    stage: 'Tháng 6–9',
    lessons: [
      { id: 29, title: 'Forward & Inverse Kinematics cho Cánh Tay Robot 6-DOF', tech: 'Python', status: 'locked' },
      { id: 30, title: 'Thuật toán SLAM 2D LiDAR & Bộ lọc Kalman mở rộng (EKF)', tech: 'C++', status: 'locked' },
      { id: 31, title: 'Điều khiển bám quỹ đạo Pure Pursuit & MPC trên AMR', tech: 'Python', status: 'locked' },
    ],
  },
  {
    tier: 'Tier 3',
    title: 'Edge AI, VLA INT4 & Thị Giác Máy Tính OpenCV',
    count: 28,
    stage: 'Tháng 10–13',
    lessons: [
      { id: 57, title: 'Lượng tử hóa mô hình INT4/INT8 trên Jetson Orin Nano', tech: 'Python', status: 'locked' },
      { id: 58, title: 'Xây dựng pipeline Vision-Language-Action (VLA) thời gian thực', tech: 'Python', status: 'locked' },
    ],
  },
  {
    tier: 'Tier 4',
    title: 'Mật Mã Học ZKP (Circom/Groth16) & TEE Hardware',
    count: 12,
    stage: 'Tháng 14–16',
    lessons: [
      { id: 85, title: 'Thiết kế mạch Circom 2.1 chứng minh ranh giới an toàn Robot', tech: 'Rust', status: 'locked' },
      { id: 86, title: 'Triển khai Purge-by-Default Zeroization trên ARM TrustZone', tech: 'Rust', status: 'locked' },
    ],
  },
  {
    tier: 'Tier 5',
    title: 'peaq Substrate L1, W3C DID & Kinh Tế M2M',
    count: 12,
    stage: 'Tháng 17–18',
    lessons: [
      { id: 97, title: 'Tích hợp W3C Machine DID & Ký giao dịch tự động từ Robot', tech: 'Rust', status: 'locked' },
      { id: 98, title: 'Thiết kế CSDL SQL & Merkle Trie cho mạng lưới 8,200+ Nodes', tech: 'SQL / Database', status: 'locked' },
    ],
  },
];

export const VIRTUAL_LABS = [
  'WASM Sandbox',
  'RAM & Stack',
  'Mạch Ảo ESP32',
  'Serial HIL',
  'Cánh Tay Robot',
  'SLAM 2D LiDAR',
  'OpenCV Camera',
  'ROS 2 Node',
  'CAN-FD / MQTT',
  'Merkle Trie',
  'Kinh Tế M2M SQL & ERD',
];

export const ROBOT_NODES = [
  {
    id: 'BARISTA-01',
    short: '1. BARISTA',
    name: 'Barista Dual-Arm 6-DOF',
    location: 'Hòa Lạc Hub · Zone A',
    did: 'did:peaq:5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
    latency: '11.2 ms',
    temp: '41.2°C',
    battery: '98% (AC)',
    task: 'Pha chế Espresso tự động · Xác minh ZKP vệ sinh',
    revenue: '$142.80 / 24h',
  },
  {
    id: 'AMR-KHO-02',
    short: '2. AMR KHO',
    name: 'Heavy-Duty AMR 500kg',
    location: 'Đà Nẵng Hub · Bay 04',
    did: 'did:peaq:5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty',
    latency: '13.8 ms',
    temp: '44.6°C',
    battery: '84%',
    task: 'Vận chuyển Pallet SLAM 2D LiDAR + Pure Pursuit',
    revenue: '$318.50 / 24h',
  },
  {
    id: 'SERVICE-03',
    short: '3. PHỤC VỤ',
    name: 'Autonomous Hospitality Bot',
    location: 'Hà Nội Tech Tower · Tầng 12',
    did: 'did:peaq:5FLSigC9HGRKVhB9FiEo4Y3koPsNmBmLJbpXg2mp1hXcS59Y',
    latency: '12.4 ms',
    temp: '38.9°C',
    battery: '91%',
    task: 'Giao hàng nội khu · Thanh toán M2M Base L2',
    revenue: '$96.40 / 24h',
  },
  {
    id: 'CAREBOT-04',
    short: '4. CAREBOT',
    name: 'HIPAA mmWave CareBot',
    location: 'Đà Nẵng Smart Clinic',
    did: 'did:peaq:5DAAnrj7VHTznn2AWBemMuyBwZWs6FNFjdyVXUeYum3PTXFy',
    latency: '9.8 ms',
    temp: '37.5°C',
    battery: '95%',
    task: 'Giám sát nhịp thở Radar mmWave · Purge-by-Default 0B',
    revenue: '$210.00 / 24h',
  },
];
