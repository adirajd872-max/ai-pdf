import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('Admin@123456', 12);

  const admin = await prisma.admin.upsert({
    where: { email: 'admin@examforge.local' },
    update: {},
    create: {
      email: 'admin@examforge.local',
      name: 'ExamForge Demo Conductor',
      passwordHash,
      organizationName: 'ExamForge National Testing Academy',
    },
  });

  const series = await prisma.testSeries.upsert({
    where: { id: 'series-jee-2026' },
    update: {},
    create: {
      id: 'series-jee-2026',
      title: 'JEE Main 2026 Mock Series',
      description: 'Full-length Physics, Chemistry, and Mathematics CBT mock exams',
      adminId: admin.id,
    },
  });

  const existingTest = await prisma.test.findUnique({
    where: { slug: 'jee-main-sample-mock' },
  });

  if (!existingTest) {
    await prisma.test.create({
      data: {
        slug: 'jee-main-sample-mock',
        title: 'JEE Main Sample CBT Mock Test #1',
        description:
          'Diagnostic CBT mock test covering Physics, Chemistry, and Mathematics with +4/-1 marking scheme.',
        conductedBy: 'ExamForge National Testing Academy',
        subjects: ['Physics', 'Chemistry', 'Mathematics'],
        durationMinutes: 60,
        totalMarks: 24,
        defaultPositiveMarks: 4,
        defaultNegativeMarks: 1,
        maxAttempts: 1,
        status: 'LIVE',
        isActive: true,
        mode: 'EXAM',
        instantResult: true,
        allowAnswerReview: true,
        showScoreOnBlock: true,
        showLeaderboard: true,
        tabSwitchLimit: 1,
        enforceFullscreen: true,
        blockCopyPaste: true,
        disableRightClick: true,
        testSeriesId: series.id,
        adminId: admin.id,
        questions: {
          create: [
            {
              orderIndex: 1,
              subject: 'Physics',
              questionText:
                'A particle moves along a straight line such that its displacement x at time t is given by x = t³ - 6t² + 3t + 4 meters. What is the velocity when the acceleration is zero?',
              optionA: '-9 m/s',
              optionB: '-12 m/s',
              optionC: '3 m/s',
              optionD: '42 m/s',
              correctOption: 'A',
              marks: 4,
              negativeMarks: 1,
              difficulty: 'MEDIUM',
              explanation: 'v = dx/dt = 3t² - 12t + 3; a = dv/dt = 6t - 12 = 0 => t = 2s. At t=2, v = 12 - 24 + 3 = -9 m/s.',
            },
            {
              orderIndex: 2,
              subject: 'Physics',
              questionText:
                'Two identical point charges +q are kept at a distance d apart. A third charge Q is placed on the line joining them such that all three charges are in equilibrium. The magnitude and sign of Q are:',
              optionA: '-q/4',
              optionB: '+q/4',
              optionC: '-q/2',
              optionD: '+q/2',
              correctOption: 'A',
              marks: 4,
              negativeMarks: 1,
              difficulty: 'EASY',
              explanation: 'By symmetry Q is at midpoint d/2. Net force on +q is zero when kq²/d² + kqQ/(d/2)² = 0 => Q = -q/4.',
            },
            {
              orderIndex: 3,
              subject: 'Chemistry',
              questionText:
                'Which of the following molecules has a non-zero dipole moment?',
              optionA: 'BF₃',
              optionB: 'CO₂',
              optionC: 'NH₃',
              optionD: 'CCl₄',
              correctOption: 'C',
              marks: 4,
              negativeMarks: 1,
              difficulty: 'EASY',
              explanation: 'NH₃ has trigonal pyramidal geometry due to a lone pair on N, giving a net dipole moment.',
            },
            {
              orderIndex: 4,
              subject: 'Chemistry',
              questionText:
                'For a first-order reaction, the half-life is 69.3 seconds. What is the rate constant k?',
              optionA: '0.01 s⁻¹',
              optionB: '0.1 s⁻¹',
              optionC: '1.0 s⁻¹',
              optionD: '0.001 s⁻¹',
              correctOption: 'A',
              marks: 4,
              negativeMarks: 1,
              difficulty: 'EASY',
              explanation: 'k = 0.693 / t₁/₂ = 0.693 / 69.3 = 0.01 s⁻¹.',
            },
            {
              orderIndex: 5,
              subject: 'Mathematics',
              questionText:
                'If the roots of the quadratic equation x² - px + q = 0 are consecutive integers, then p² - 4q equals:',
              optionA: '0',
              optionB: '1',
              optionC: '2',
              optionD: '4',
              correctOption: 'B',
              marks: 4,
              negativeMarks: 1,
              difficulty: 'MEDIUM',
              explanation: 'Difference of roots |α - β| = 1. (α - β)² = (α + β)² - 4αβ = p² - 4q = 1.',
            },
            {
              orderIndex: 6,
              subject: 'Mathematics',
              questionText:
                'Evaluate the definite integral ∫₀^(π/2) [sin(x) / (sin(x) + cos(x))] dx:',
              optionA: 'π/2',
              optionB: 'π/4',
              optionC: 'π/6',
              optionD: '1',
              correctOption: 'B',
              marks: 4,
              negativeMarks: 1,
              difficulty: 'HARD',
              explanation: 'Using King’s property I = ∫₀^(π/2) cos(x)/(sin(x)+cos(x)) dx, 2I = ∫₀^(π/2) 1 dx = π/2 => I = π/4.',
            },
          ],
        },
      },
    });
  }

  console.log('Seeded ExamForge demo admin and sample test.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
