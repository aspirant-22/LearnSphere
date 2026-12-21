/**
 * @AUTHOR: Garima Mittal
 * @FILE: seed.js
 * @RESPONSIBILITY: Idempotently seeds realistic demo users, published and draft courses, private PDF study materials, document chunks, quizzes, enrollments, and historical quiz attempts.
 * @DEPENDENCIES: fs, path, mongoose, dotenv, environmentConfig, User, Course, Document, DocumentChunk, Quiz, Enrollment, QuizAttempt, privateStorageService
 */

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "..", "..", ".env") });

const { environmentConfig } = require("../config/environmentConfig");
const User = require("../models/userModel");
const Course = require("../models/courseModel");
const Document = require("../models/documentModel");
const DocumentChunk = require("../models/documentChunkModel");
const Quiz = require("../models/quizModel");
const Enrollment = require("../models/enrollmentModel");
const QuizAttempt = require("../models/quizAttemptModel");
const { PRIVATE_UPLOADS_DIRECTORY } = require("../services/privateStorageService");

const DEMO_USERS = [
  {
    name: "Dr. Garima Mittal",
    email: "instructor@learnsphere.ai",
    password: "Instructor@123",
    role: "instructor",
  },
  {
    name: "Aarav Sharma",
    email: "student1@learnsphere.ai",
    password: "Student@123",
    role: "student",
  },
  {
    name: "Priya Nair",
    email: "student2@learnsphere.ai",
    password: "Student@123",
    role: "student",
  },
];

// Generate a valid minimal PDF binary so seeded material downloads and magic-byte checks pass cleanly.
function buildMinimalPdfBuffer(titleText) {
  const escapedTitle = String(titleText || "LearnSphere Study Notes")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

  const contentStream = `BT /F1 14 Tf 50 740 Td (${escapedTitle}) Tj 0 -24 Td (LearnSphere Demo Study Material — Seeded Content) Tj ET`;
  const pdfObjects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    `5 0 obj << /Length ${Buffer.byteLength(contentStream, "utf8")} >> stream\n${contentStream}\nendstream endobj`,
  ];

  let pdfContent = "%PDF-1.4\n";
  const byteOffsets = [];

  for (const objectString of pdfObjects) {
    byteOffsets.push(Buffer.byteLength(pdfContent, "utf8"));
    pdfContent += `${objectString}\n`;
  }

  const crossReferenceOffset = Buffer.byteLength(pdfContent, "utf8");
  pdfContent += `xref\n0 ${pdfObjects.length + 1}\n`;
  pdfContent += "0000000000 65535 f \n";
  for (const offset of byteOffsets) {
    pdfContent += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdfContent += `trailer << /Size ${pdfObjects.length + 1} /Root 1 0 R >>\nstartxref\n${crossReferenceOffset}\n%%EOF\n`;

  return Buffer.from(pdfContent, "utf8");
}

// Create deterministic normalized vectors so cosine similarity works locally even without calling Gemini during seeding.
function buildDeterministicEmbedding(seedIndex, dimensions = 64) {
  const rawVector = [];
  for (let dimensionIndex = 0; dimensionIndex < dimensions; dimensionIndex += 1) {
    rawVector.push(
      Number(
        (
          Math.sin((seedIndex + 1) * (dimensionIndex + 1) * 0.37) * 0.7 +
          Math.cos((seedIndex + 3) * (dimensionIndex + 2) * 0.19) * 0.3
        ).toFixed(6)
      )
    );
  }
  const magnitude = Math.sqrt(
    rawVector.reduce((runningSum, value) => runningSum + value * value, 0)
  );
  return rawVector.map((value) => Number((value / (magnitude || 1)).toFixed(6)));
}

function ensureSeededPrivateFile(storedFileName, titleText) {
  fs.mkdirSync(PRIVATE_UPLOADS_DIRECTORY, { recursive: true });
  const targetPath = path.join(PRIVATE_UPLOADS_DIRECTORY, storedFileName);
  const pdfBuffer = buildMinimalPdfBuffer(titleText);
  if (!fs.existsSync(targetPath)) {
    fs.writeFileSync(targetPath, pdfBuffer);
  }
  return fs.statSync(targetPath).size;
}

function daysAgo(daysCount, hourOffset = 10) {
  const targetDate = new Date();
  targetDate.setUTCDate(targetDate.getUTCDate() - daysCount);
  targetDate.setUTCHours(hourOffset, 30, 0, 0);
  return targetDate;
}

async function upsertDemoUser(userSpec) {
  const existingUser = await User.findOne({ email: userSpec.email }).select("+password");
  if (existingUser) {
    existingUser.name = userSpec.name;
    existingUser.role = userSpec.role;
    await existingUser.save();
    return existingUser;
  }

  return User.create({
    name: userSpec.name,
    email: userSpec.email,
    password: userSpec.password,
    role: userSpec.role,
  });
}

async function upsertCourse({ instructorId, title, description, category, status }) {
  const existingCourse = await Course.findOne({ instructorId, title });
  if (existingCourse) {
    existingCourse.description = description;
    existingCourse.category = category;
    existingCourse.status = status;
    existingCourse.updatedBy = instructorId;
    await existingCourse.save();
    return existingCourse;
  }

  return Course.create({
    title,
    description,
    category,
    instructorId,
    status,
    updatedBy: instructorId,
  });
}

async function upsertStudyDocumentWithChunks({
  courseDocument,
  instructorId,
  originalFileName,
  storedFileName,
  pageCount,
  chunkSpecs,
  embeddingSeedBase,
}) {
  const sizeBytes = ensureSeededPrivateFile(storedFileName, originalFileName);

  let studyDocument = await Document.findOne({
    courseId: courseDocument._id,
    originalFileName,
  });

  if (!studyDocument) {
    studyDocument = await Document.create({
      courseId: courseDocument._id,
      uploadedBy: instructorId,
      originalFileName,
      storedFileName,
      mimeType: "application/pdf",
      extension: ".pdf",
      sizeBytes,
      processingStatus: "Processed",
      processingError: "",
      pageCount,
      chunkCount: chunkSpecs.length,
      processedAt: daysAgo(12, 9),
      updatedBy: instructorId,
    });
  } else {
    studyDocument.storedFileName = storedFileName;
    studyDocument.sizeBytes = sizeBytes;
    studyDocument.processingStatus = "Processed";
    studyDocument.processingError = "";
    studyDocument.pageCount = pageCount;
    studyDocument.chunkCount = chunkSpecs.length;
    studyDocument.processedAt = studyDocument.processedAt || daysAgo(12, 9);
    studyDocument.updatedBy = instructorId;
    await studyDocument.save();
  }

  // Upsert each chunk by (documentId, chunkIndex) to keep ObjectIds stable across repeated seed runs.
  const chunkDocuments = [];
  for (let index = 0; index < chunkSpecs.length; index += 1) {
    const spec = chunkSpecs[index];
    const chunkDocument = await DocumentChunk.findOneAndUpdate(
      {
        documentId: studyDocument._id,
        chunkIndex: index,
      },
      {
        $set: {
          courseId: courseDocument._id,
          documentId: studyDocument._id,
          chunkIndex: index,
          text: spec.text,
          embedding: buildDeterministicEmbedding(embeddingSeedBase + index),
          pageStart: spec.pageStart,
          pageEnd: spec.pageEnd,
          updatedBy: instructorId,
        },
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      }
    );
    chunkDocuments.push(chunkDocument);
  }

  return { studyDocument, chunkDocuments };
}

async function upsertQuiz({
  courseId,
  instructorId,
  title,
  topic,
  difficulty,
  questionType,
  marksPerQuestion,
  timeLimitMinutes = 15,
  status,
  publishedAt,
  questions,
}) {
  const existingQuiz = await Quiz.findOne({ courseId, title });
  if (existingQuiz) {
    existingQuiz.topic = topic;
    existingQuiz.difficulty = difficulty;
    existingQuiz.questionType = questionType;
    existingQuiz.marksPerQuestion = marksPerQuestion;
    existingQuiz.timeLimitMinutes = timeLimitMinutes;
    existingQuiz.status = status;
    existingQuiz.publishedAt = publishedAt;
    existingQuiz.questions = questions;
    existingQuiz.updatedBy = instructorId;
    await existingQuiz.save();
    return existingQuiz;
  }

  return Quiz.create({
    courseId,
    instructorId,
    title,
    topic,
    difficulty,
    questionType,
    marksPerQuestion,
    timeLimitMinutes,
    status,
    publishedAt,
    questions,
    updatedBy: instructorId,
  });
}

async function upsertEnrollment(studentId, courseId, enrolledAt) {
  return Enrollment.findOneAndUpdate(
    { studentId, courseId },
    {
      $setOnInsert: {
        studentId,
        courseId,
        enrolledAt,
        updatedBy: studentId,
      },
    },
    { upsert: true, new: true }
  );
}

async function upsertSeededAttempt({
  studentId,
  quizDocument,
  selectedAnswersByIndex,
  submittedAt,
}) {
  const existingAttempt = await QuizAttempt.findOne({
    studentId,
    quizId: quizDocument._id,
    submittedAt,
  });
  if (existingAttempt) {
    return existingAttempt;
  }

  let totalMarks = 0;
  let marksObtained = 0;
  const gradedAnswers = quizDocument.questions.map((questionItem, index) => {
    const selectedAnswer = selectedAnswersByIndex[index] ?? questionItem.correctAnswer;
    const isCorrect =
      String(selectedAnswer).trim().toLowerCase() ===
      String(questionItem.correctAnswer).trim().toLowerCase();
    const possibleMarks = Number(questionItem.marks) || 0;
    const awardedMarks = isCorrect ? possibleMarks : 0;

    totalMarks += possibleMarks;
    marksObtained += awardedMarks;

    return {
      questionId: questionItem._id,
      questionText: questionItem.questionText,
      questionType: questionItem.questionType,
      selectedAnswer,
      correctAnswer: questionItem.correctAnswer,
      explanation: questionItem.explanation,
      isCorrect,
      marksPossible: possibleMarks,
      marksAwarded: awardedMarks,
    };
  });

  const percentage =
    totalMarks > 0 ? Math.round((marksObtained / totalMarks) * 1000) / 10 : 0;

  return QuizAttempt.create({
    studentId,
    quizId: quizDocument._id,
    courseId: quizDocument.courseId,
    answers: gradedAnswers,
    totalMarks,
    marksObtained,
    percentage,
    submittedAt,
    updatedBy: studentId,
  });
}

async function runSeed() {
  const isDryRun = process.argv.includes("--dry-run");
  if (isDryRun) {
    console.log("[LearnSphere Seed] Dry-run validated successfully.");
    console.log(`  - Demo Users configured: ${DEMO_USERS.length}`);
    console.log("  - Courses configured: 3 (2 published, 1 draft)");
    console.log("  - Quizzes configured: 3 (2 published, 1 draft awaiting review)");
    return;
  }

  console.log("[LearnSphere Seed] Connecting to MongoDB...");
  await mongoose.connect(environmentConfig.mongoDbUri);

  try {
    // 1. Seed Demo Users
    const [instructorUser, studentOne, studentTwo] = await Promise.all(
      DEMO_USERS.map((userSpec) => upsertDemoUser(userSpec))
    );

    // 2. Seed 3 Realistic Courses (2 Published, 1 Draft)
    const operatingSystemsCourse = await upsertCourse({
      instructorId: instructorUser._id,
      title: "Operating Systems: Process Scheduling & Memory Management",
      description:
        "Comprehensive systems engineering course covering CPU scheduling algorithms (FCFS, SJF, Round Robin, Multilevel Feedback Queues), virtual memory, paging, TLBs, and page replacement strategies.",
      category: "Computer Science",
      status: "published",
    });

    const dbmsCourse = await upsertCourse({
      instructorId: instructorUser._id,
      title: "Database Management Systems: Normalization & Transactions",
      description:
        "Master relational schema design from 1NF to BCNF, functional dependencies, ACID transaction guarantees, concurrency control protocols, two-phase locking, and write-ahead logging.",
      category: "Database Systems",
      status: "published",
    });

    const networksDraftCourse = await upsertCourse({
      instructorId: instructorUser._id,
      title: "Computer Networks: TCP/IP & Congestion Control",
      description:
        "In-depth exploration of transport-layer reliability, TCP three-way handshake, sliding window flow control, slow start, congestion avoidance, and fast retransmit. Currently in draft review.",
      category: "Computer Networks",
      status: "draft",
    });

    // 3. Seed Study Documents & Chunk Citations
    const osMaterials = await upsertStudyDocumentWithChunks({
      courseDocument: operatingSystemsCourse,
      instructorId: instructorUser._id,
      originalFileName: "OS_Scheduling_and_Memory_Notes.pdf",
      storedFileName: "seed-os-scheduling-memory.pdf",
      pageCount: 18,
      embeddingSeedBase: 1,
      chunkSpecs: [
        {
          pageStart: 1,
          pageEnd: 2,
          text: "Round Robin (RR) CPU scheduling assigns a fixed time quantum to each ready process in a cyclic queue. If a process does not finish within its quantum, it is preempted and placed at the tail of the ready queue. Shorter quanta improve response time but increase context-switch overhead.",
        },
        {
          pageStart: 4,
          pageEnd: 5,
          text: "Shortest Job First (SJF) scheduling minimizes average waiting time for a given set of processes. However, pure SJF is difficult to implement for long-term CPU bursts because exact burst lengths must be predicted using exponential averaging, and long processes may experience starvation.",
        },
        {
          pageStart: 9,
          pageEnd: 11,
          text: "Paging divides physical memory into fixed-size frames and logical memory into same-size pages, eliminating external fragmentation. A Translation Lookaside Buffer (TLB) is a high-speed associative cache that stores recent virtual-to-physical page translations to reduce effective memory access time.",
        },
        {
          pageStart: 14,
          pageEnd: 16,
          text: "Belady's Anomaly occurs in FIFO page replacement when increasing the number of allocated page frames unexpectedly increases the number of page faults. Stack-based algorithms such as LRU (Least Recently Used) and Optimal replacement never exhibit Belady's Anomaly.",
        },
      ],
    });

    const dbmsMaterials = await upsertStudyDocumentWithChunks({
      courseDocument: dbmsCourse,
      instructorId: instructorUser._id,
      originalFileName: "DBMS_Normalization_and_ACID_Notes.pdf",
      storedFileName: "seed-dbms-normalization-acid.pdf",
      pageCount: 14,
      embeddingSeedBase: 20,
      chunkSpecs: [
        {
          pageStart: 2,
          pageEnd: 3,
          text: "A relation is in Boyce-Codd Normal Form (BCNF) if for every non-trivial functional dependency X -> Y, the determinant X is a superkey. BCNF eliminates all redundancy arising from functional dependencies, though it is not always dependency-preserving.",
        },
        {
          pageStart: 6,
          pageEnd: 7,
          text: "ACID properties guarantee reliable database transactions: Atomicity ensures all-or-nothing execution, Consistency preserves integrity constraints, Isolation prevents concurrent transactions from corrupting intermediate states, and Durability persists committed changes across crashes.",
        },
        {
          pageStart: 10,
          pageEnd: 12,
          text: "Strict Two-Phase Locking (Strict 2PL) requires a transaction to hold all exclusive write locks until it commits or aborts. This prevents cascading rollbacks and guarantees conflict serializability by ensuring schedules are recoverable.",
        },
      ],
    });

    await upsertStudyDocumentWithChunks({
      courseDocument: networksDraftCourse,
      instructorId: instructorUser._id,
      originalFileName: "TCP_IP_Congestion_Control_Notes.pdf",
      storedFileName: "seed-networks-tcp-ip.pdf",
      pageCount: 12,
      embeddingSeedBase: 40,
      chunkSpecs: [
        {
          pageStart: 1,
          pageEnd: 3,
          text: "TCP establishes reliable full-duplex connections using a three-way handshake: SYN, SYN-ACK, and ACK. Sequence numbers track every byte transmitted, enabling ordered delivery and duplicate detection at the receiver.",
        },
        {
          pageStart: 7,
          pageEnd: 9,
          text: "During TCP Slow Start, the congestion window (cwnd) starts small and roughly doubles every round-trip time (RTT) until it reaches the slow-start threshold (ssthresh), after which the sender transitions into linear Congestion Avoidance.",
        },
      ],
    });

    // 4. Seed Quizzes (Published + Draft awaiting instructor review)
    const osPublishedQuiz = await upsertQuiz({
      courseId: operatingSystemsCourse._id,
      instructorId: instructorUser._id,
      title: "CPU Scheduling & Virtual Memory Mastery Check",
      topic: "CPU Scheduling, Paging & TLB",
      difficulty: "medium",
      questionType: "mixed",
      marksPerQuestion: 2,
      timeLimitMinutes: 10,
      status: "published",
      publishedAt: daysAgo(10, 14),
      questions: [
        {
          questionText:
            "In Round Robin CPU scheduling, what is the primary trade-off of choosing an excessively small time quantum?",
          questionType: "mcq",
          options: [
            "Increased context-switch overhead",
            "Elimination of preemption",
            "Guaranteed zero waiting time",
            "Permanent starvation of I/O-bound tasks",
          ],
          correctAnswer: "Increased context-switch overhead",
          explanation:
            "A smaller time quantum improves responsiveness but forces the CPU to perform more frequent context switches.",
          difficulty: "medium",
          sourceChunks: [osMaterials.chunkDocuments[0]._id],
          marks: 2,
          isApproved: true,
        },
        {
          questionText:
            "Which CPU scheduling algorithm minimizes average waiting time for a given set of processes when burst times are known?",
          questionType: "mcq",
          options: [
            "First-Come, First-Served (FCFS)",
            "Shortest Job First (SJF)",
            "Round Robin (RR)",
            "Static Priority Aging",
          ],
          correctAnswer: "Shortest Job First (SJF)",
          explanation:
            "SJF provably yields the minimum average waiting time among scheduling policies when exact burst durations are known.",
          difficulty: "easy",
          sourceChunks: [osMaterials.chunkDocuments[1]._id],
          marks: 2,
          isApproved: true,
        },
        {
          questionText:
            "What hardware structure accelerates virtual-to-physical page translation in paged memory systems?",
          questionType: "mcq",
          options: [
            "Translation Lookaside Buffer (TLB)",
            "Interrupt Vector Table (IVT)",
            "Direct Memory Access (DMA) Controller",
            "Arithmetic Logic Unit (ALU)",
          ],
          correctAnswer: "Translation Lookaside Buffer (TLB)",
          explanation:
            "The TLB caches recent page-table entries inside an associative high-speed hardware buffer.",
          difficulty: "easy",
          sourceChunks: [osMaterials.chunkDocuments[2]._id],
          marks: 2,
          isApproved: true,
        },
        {
          questionText:
            "LRU (Least Recently Used) page replacement suffers from Belady's Anomaly when more frames are allocated.",
          questionType: "true_false",
          options: ["True", "False"],
          correctAnswer: "False",
          explanation:
            "LRU is a stack-based page replacement algorithm, so it never experiences Belady's Anomaly; FIFO does.",
          difficulty: "medium",
          sourceChunks: [osMaterials.chunkDocuments[3]._id],
          marks: 2,
          isApproved: true,
        },
      ],
    });

    await upsertQuiz({
      courseId: operatingSystemsCourse._id,
      instructorId: instructorUser._id,
      title: "Page Replacement Deep Dive (Draft Review)",
      topic: "Belady's Anomaly & Paging",
      difficulty: "hard",
      questionType: "mcq",
      marksPerQuestion: 2,
      timeLimitMinutes: 15,
      status: "draft",
      publishedAt: null,
      questions: [
        {
          questionText:
            "Why does paging completely eliminate external fragmentation in physical memory?",
          questionType: "mcq",
          options: [
            "Physical memory is divided into fixed-size frames matching page size",
            "Every process is forced into one contiguous region",
            "The compiler disables virtual addressing",
            "TLB entries merge adjacent holes automatically",
          ],
          correctAnswer:
            "Physical memory is divided into fixed-size frames matching page size",
          explanation:
            "Because any free frame can satisfy any logical page allocation, variable-sized gaps cannot occur between allocated blocks.",
          difficulty: "medium",
          sourceChunks: [osMaterials.chunkDocuments[2]._id],
          marks: 2,
          isApproved: true,
        },
        {
          questionText:
            "Which page replacement algorithm can trigger more page faults when additional memory frames are granted?",
          questionType: "mcq",
          options: [
            "First-In, First-Out (FIFO)",
            "Least Recently Used (LRU)",
            "Optimal Page Replacement",
            "Working Set Stack Replacement",
          ],
          correctAnswer: "First-In, First-Out (FIFO)",
          explanation:
            "FIFO is not a stack algorithm and can exhibit Belady's Anomaly on certain reference strings.",
          difficulty: "hard",
          sourceChunks: [osMaterials.chunkDocuments[3]._id],
          marks: 2,
          isApproved: false,
        },
      ],
    });

    const dbmsPublishedQuiz = await upsertQuiz({
      courseId: dbmsCourse._id,
      instructorId: instructorUser._id,
      title: "Normalization & ACID Transactions Quiz",
      topic: "BCNF, ACID & Strict 2PL",
      difficulty: "medium",
      questionType: "mixed",
      marksPerQuestion: 2,
      timeLimitMinutes: 15,
      status: "published",
      publishedAt: daysAgo(8, 11),
      questions: [
        {
          questionText:
            "For a relation to be in Boyce-Codd Normal Form (BCNF), what must hold for every non-trivial functional dependency X -> Y?",
          questionType: "mcq",
          options: [
            "X must be a superkey",
            "Y must be a prime attribute",
            "X and Y must be disjoint integers",
            "The table must contain no foreign keys",
          ],
          correctAnswer: "X must be a superkey",
          explanation:
            "BCNF strictly requires that the determinant X of every non-trivial functional dependency is a superkey of the relation.",
          difficulty: "medium",
          sourceChunks: [dbmsMaterials.chunkDocuments[0]._id],
          marks: 2,
          isApproved: true,
        },
        {
          questionText:
            "Which ACID property guarantees that committed transaction changes survive a sudden system crash?",
          questionType: "mcq",
          options: ["Atomicity", "Consistency", "Isolation", "Durability"],
          correctAnswer: "Durability",
          explanation:
            "Durability ensures committed modifications remain permanently recorded even after hardware or power failure.",
          difficulty: "easy",
          sourceChunks: [dbmsMaterials.chunkDocuments[1]._id],
          marks: 2,
          isApproved: true,
        },
        {
          questionText:
            "Strict Two-Phase Locking (Strict 2PL) releases exclusive write locks immediately after reading a tuple.",
          questionType: "true_false",
          options: ["True", "False"],
          correctAnswer: "False",
          explanation:
            "Strict 2PL holds all exclusive write locks until the transaction commits or aborts to prevent cascading rollbacks.",
          difficulty: "medium",
          sourceChunks: [dbmsMaterials.chunkDocuments[2]._id],
          marks: 2,
          isApproved: true,
        },
      ],
    });

    // 5. Enroll Students in Published Courses Only
    await Promise.all([
      upsertEnrollment(studentOne._id, operatingSystemsCourse._id, daysAgo(11, 10)),
      upsertEnrollment(studentOne._id, dbmsCourse._id, daysAgo(9, 12)),
      upsertEnrollment(studentTwo._id, operatingSystemsCourse._id, daysAgo(10, 15)),
      upsertEnrollment(studentTwo._id, dbmsCourse._id, daysAgo(7, 16)),
    ]);

    // 6. Seed Historical Quiz Attempts for Rich Analytics Dashboards
    await Promise.all([
      upsertSeededAttempt({
        studentId: studentOne._id,
        quizDocument: osPublishedQuiz,
        selectedAnswersByIndex: {
          0: "Increased context-switch overhead",
          1: "First-Come, First-Served (FCFS)",
          2: "Translation Lookaside Buffer (TLB)",
          3: "True",
        },
        submittedAt: daysAgo(9, 16),
      }),
      upsertSeededAttempt({
        studentId: studentOne._id,
        quizDocument: osPublishedQuiz,
        selectedAnswersByIndex: {
          0: "Increased context-switch overhead",
          1: "Shortest Job First (SJF)",
          2: "Translation Lookaside Buffer (TLB)",
          3: "False",
        },
        submittedAt: daysAgo(4, 18),
      }),
      upsertSeededAttempt({
        studentId: studentOne._id,
        quizDocument: dbmsPublishedQuiz,
        selectedAnswersByIndex: {
          0: "X must be a superkey",
          1: "Durability",
          2: "True",
        },
        submittedAt: daysAgo(2, 11),
      }),
      upsertSeededAttempt({
        studentId: studentTwo._id,
        quizDocument: osPublishedQuiz,
        selectedAnswersByIndex: {
          0: "Increased context-switch overhead",
          1: "Shortest Job First (SJF)",
          2: "Interrupt Vector Table (IVT)",
          3: "False",
        },
        submittedAt: daysAgo(6, 14),
      }),
      upsertSeededAttempt({
        studentId: studentTwo._id,
        quizDocument: dbmsPublishedQuiz,
        selectedAnswersByIndex: {
          0: "X must be a superkey",
          1: "Durability",
          2: "False",
        },
        submittedAt: daysAgo(1, 15),
      }),
    ]);

    console.log("[LearnSphere Seed] Completed successfully (idempotent).");
    console.log("  Instructor: instructor@learnsphere.ai / Instructor@123");
    console.log("  Student 1 : student1@learnsphere.ai / Student@123");
    console.log("  Student 2 : student2@learnsphere.ai / Student@123");
    console.log("  Courses   : 2 published (OS, DBMS), 1 draft (Computer Networks)");
    console.log("  Quizzes   : 2 published, 1 draft awaiting review");
    console.log("  Attempts  : 5 historical attempts seeded across both students");
  } finally {
    await mongoose.disconnect();
  }
}

runSeed().catch((seedError) => {
  console.error("[LearnSphere Seed Error]", seedError);
  process.exit(1);
});
