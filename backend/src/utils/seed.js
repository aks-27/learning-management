const User = require('../models/User');
const Exam = require('../models/Exam');
const Question = require('../models/Question');
const { EXAM_DURATION_MINUTES } = require('../config/env');

async function seedDatabase({ force = false } = {}) {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !force) {
    return { seeded: false, message: 'Database already contains data' };
  }

  let admin = await User.findOne({ email: 'admin@examportal.com' });
  if (!admin) {
    const adminHash = await User.hashPassword('Admin@123');
    admin = await User.create({
      name: 'Portal Administrator',
      email: 'admin@examportal.com',
      passwordHash: adminHash,
      role: 'admin'
    });
  }

  let candidate1 = await User.findOne({ email: 'candidate@examportal.com' });
  if (!candidate1) {
    const candidateHash = await User.hashPassword('Candidate@123');
    candidate1 = await User.create({
      name: 'Alex Johnson',
      email: 'candidate@examportal.com',
      passwordHash: candidateHash,
      role: 'candidate'
    });
  }

  let candidate2 = await User.findOne({ email: 'priya@examportal.com' });
  if (!candidate2) {
    const candidateHash2 = await User.hashPassword('Candidate@123');
    candidate2 = await User.create({
      name: 'Priya Sharma',
      email: 'priya@examportal.com',
      passwordHash: candidateHash2,
      role: 'candidate'
    });
  }

  const existingExams = await Exam.countDocuments();
  if (existingExams === 0) {
    const meanExam = await Exam.create({
      title: 'MEAN Stack Senior Assessment',
      description:
        'Comprehensive 30-minute assessment covering MongoDB, Express.js, Angular, Node.js, REST architecture, and security best practices.',
      durationMinutes: EXAM_DURATION_MINUTES,
      passingPercentage: 50,
      isPublished: true,
      createdBy: admin._id
    });

    const meanQuestions = [
      {
        examId: meanExam._id,
        order: 1,
        text: 'Which MongoDB operator is used to atomically add an element to an array only if it does not already exist?',
        options: ['$push', '$addToSet', '$appendUnique', '$setUnion'],
        correctOptionIndex: 1,
        marks: 2
      },
      {
        examId: meanExam._id,
        order: 2,
        text: 'In Express.js, what is the signature of a custom error-handling middleware function?',
        options: [
          '(req, res, next)',
          '(err, req, res)',
          '(err, req, res, next)',
          '(error, res, next)'
        ],
        correctOptionIndex: 2,
        marks: 2
      },
      {
        examId: meanExam._id,
        order: 3,
        text: 'Which RxJS operator cancels previous inner observables when a new outer value is emitted?',
        options: ['mergeMap', 'concatMap', 'switchMap', 'exhaustMap'],
        correctOptionIndex: 2,
        marks: 2
      },
      {
        examId: meanExam._id,
        order: 4,
        text: 'Which HTTP status code is most appropriate when a client attempts to submit an examination that was already submitted?',
        options: ['200 OK', '400 Bad Request', '404 Not Found', '409 Conflict'],
        correctOptionIndex: 3,
        marks: 2
      },
      {
        examId: meanExam._id,
        order: 5,
        text: 'In Node.js, which phase of the Event Loop executes callbacks scheduled by setImmediate()?',
        options: ['Timers phase', 'Poll phase', 'Check phase', 'Close callbacks phase'],
        correctOptionIndex: 2,
        marks: 2
      },
      {
        examId: meanExam._id,
        order: 6,
        text: 'Why should an examination countdown timer be validated on the backend rather than solely in Angular?',
        options: [
          'Angular cannot run setInterval in production builds',
          'Client clocks and JavaScript memory can be manipulated by the user',
          'MongoDB requires server timestamps for all queries',
          'Express.js automatically terminates connections after 30 minutes'
        ],
        correctOptionIndex: 1,
        marks: 2
      },
      {
        examId: meanExam._id,
        order: 7,
        text: 'In Angular, what is the primary purpose of an HttpInterceptor?',
        options: [
          'To compile templates ahead of time',
          'To inspect and transform outgoing HTTP requests and incoming responses globally',
          'To manage component change detection cycles',
          'To lazy-load feature modules'
        ],
        correctOptionIndex: 1,
        marks: 2
      },
      {
        examId: meanExam._id,
        order: 8,
        text: 'Which Mongoose schema option prevents a field such as passwordHash from being returned by default in queries?',
        options: ['private: true', 'hidden: true', 'select: false', 'omit: true'],
        correctOptionIndex: 2,
        marks: 2
      },
      {
        examId: meanExam._id,
        order: 9,
        text: 'What does JWT stand for in web authentication?',
        options: [
          'JavaScript Web Transmission',
          'JSON Web Token',
          'JSON Wire Transport',
          'Java Web Tokenization'
        ],
        correctOptionIndex: 1,
        marks: 1
      },
      {
        examId: meanExam._id,
        order: 10,
        text: 'Which Angular route guard interface controls whether a user can navigate to a route?',
        options: ['CanActivate', 'CanDeactivateOnly', 'RouteResolver', 'PreloadStrategy'],
        correctOptionIndex: 0,
        marks: 1
      }
    ];

    await Question.insertMany(meanQuestions);

    const jsExam = await Exam.create({
      title: 'JavaScript & Web Fundamentals',
      description:
        '30-minute core assessment testing asynchronous JavaScript, closures, HTTP semantics, and browser APIs.',
      durationMinutes: EXAM_DURATION_MINUTES,
      passingPercentage: 40,
      isPublished: true,
      createdBy: admin._id
    });

    await Question.insertMany([
      {
        examId: jsExam._id,
        order: 1,
        text: 'Which method resolves as soon as any of the promises in an iterable fulfills, ignoring rejections unless all reject?',
        options: ['Promise.all', 'Promise.race', 'Promise.any', 'Promise.allSettled'],
        correctOptionIndex: 2,
        marks: 2
      },
      {
        examId: jsExam._id,
        order: 2,
        text: 'Which browser API is specifically designed to reliably send small analytics or activity payloads when a page is being unloaded?',
        options: ['XMLHttpRequest synchronous mode', 'navigator.sendBeacon()', 'window.postMessage()', 'localStorage.flush()'],
        correctOptionIndex: 1,
        marks: 2
      },
      {
        examId: jsExam._id,
        order: 3,
        text: 'What is the output type of typeof null in JavaScript?',
        options: ['"null"', '"undefined"', '"object"', '"boolean"'],
        correctOptionIndex: 2,
        marks: 1
      },
      {
        examId: jsExam._id,
        order: 4,
        text: 'Which HTTP method is idempotent and typically used to replace or upsert a specific resource?',
        options: ['POST', 'PUT', 'CONNECT', 'TRACE'],
        correctOptionIndex: 1,
        marks: 1
      },
      {
        examId: jsExam._id,
        order: 5,
        text: 'Which array method creates a new array populated with the results of calling a function on every element?',
        options: ['forEach', 'filter', 'map', 'reduce'],
        correctOptionIndex: 2,
        marks: 1
      }
    ]);
  }

  return { seeded: true, message: 'Seeded default users and sample examinations' };
}

module.exports = { seedDatabase };
