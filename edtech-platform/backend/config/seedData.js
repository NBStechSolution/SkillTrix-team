const { getDb, serverTimestamp } = require('./firebase');

const STARTER_COURSES = [
    {
        id: 'course_1',
        title: 'Full-Stack React & Node Bootcamp',
        description: 'Master the MERN stack by building 5 production-ready applications with modern best practices.',
        category: 'Web Dev',
        price: 1999,
        instructor: 'Dr. Sarah Jenkins',
        theme: 'bg-indigo',
        rating: 4.9,
        reviewsCnt: 120,
        enrolled: 450,
        status: 'Published',
        notesUrl: '/api/courses/course_1/notes-summary',
        modules: [
            {
                id: 'mod_1',
                title: 'Module 1: Modern JavaScript & Express Foundations',
                lessons: [
                    {
                        id: 'course_1_lesson_1',
                        title: '1.1 Async JavaScript & Event Loop Deep Dive',
                        duration: '14:20',
                        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
                        summary: 'Understand call stacks, microtasks, promises, and async/await patterns in Node.js.'
                    },
                    {
                        id: 'course_1_lesson_2',
                        title: '1.2 Express Middleware & REST API Architecture',
                        duration: '18:45',
                        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
                        summary: 'Build modular Express routers, auth middleware, and structured error handlers.'
                    }
                ]
            },
            {
                id: 'mod_2',
                title: 'Module 2: React State, Hooks & Cloud Deployment',
                lessons: [
                    {
                        id: 'course_1_lesson_3',
                        title: '2.1 Component Composition & Custom Hooks',
                        duration: '21:10',
                        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                        summary: 'Extract reusable state logic and build responsive UI dashboards.'
                    }
                ]
            }
        ]
    },
    {
        id: 'course_2',
        title: 'Python for Data Science & AI',
        description: 'Learn Pandas, NumPy, Scikit-Learn and build real AI models from scratch.',
        category: 'Data Science',
        price: 2499,
        instructor: 'Prof. Arjun Mehta',
        theme: 'bg-emerald',
        rating: 4.8,
        reviewsCnt: 85,
        enrolled: 310,
        status: 'Published',
        modules: [
            {
                id: 'mod_1',
                title: 'Module 1: Data Wrangling with NumPy & Pandas',
                lessons: [
                    {
                        id: 'course_2_lesson_1',
                        title: '1.1 Vectorized Computations with NumPy',
                        duration: '16:00',
                        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
                        summary: 'Perform high-speed numerical transformations using broadcasting and slices.'
                    },
                    {
                        id: 'course_2_lesson_2',
                        title: '1.2 Feature Engineering with DataFrames',
                        duration: '22:15',
                        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
                        summary: 'Clean, aggregate, and normalize real-world datasets.'
                    }
                ]
            }
        ]
    },
    {
        id: 'course_3',
        title: 'UI/UX Design Masterclass',
        description: 'Learn Figma, design systems, accessibility, and modern aesthetics to build premium interfaces.',
        category: 'Design',
        price: 1499,
        instructor: 'Elena Rostova',
        theme: 'bg-rose',
        rating: 4.9,
        reviewsCnt: 210,
        enrolled: 520,
        status: 'Published',
        modules: [
            {
                id: 'mod_1',
                title: 'Module 1: Visual Hierarchy & Design Systems',
                lessons: [
                    {
                        id: 'course_3_lesson_1',
                        title: '1.1 Typography, Spacing & Color Contrast',
                        duration: '15:30',
                        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                        summary: 'Craft accessible light and dark mode themes with CSS variables.'
                    }
                ]
            }
        ]
    },
    {
        id: 'course_4',
        title: 'Git, REST APIs & Cloud Launchpad',
        description: 'Open-access foundational cohort covering Git workflows, HTTP APIs, security hygiene, and cloud deployment.',
        category: 'Web Dev',
        price: 0,
        instructor: 'SkillTrix Core Team',
        theme: 'bg-indigo',
        rating: 4.9,
        reviewsCnt: 64,
        enrolled: 280,
        status: 'Published',
        modules: [
            {
                id: 'mod_1',
                title: 'Module 1: Version Control & API Basics',
                lessons: [
                    {
                        id: 'course_4_lesson_1',
                        title: '1.1 Branching, Pull Requests & Clean Commits',
                        duration: '12:15',
                        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
                        summary: 'Collaborate safely with feature branches and atomic commits.'
                    },
                    {
                        id: 'course_4_lesson_2',
                        title: '1.2 HTTP Status Codes & JSON REST Contracts',
                        duration: '14:40',
                        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                        summary: 'Design predictable endpoints and debug client-server payloads.'
                    }
                ]
            }
        ]
    }
];

const STARTER_QUIZZES = {
    course_1: {
        title: 'Full-Stack React & Node Final Quiz',
        passingScore: 40,
        questions: [
            {
                id: 'q1',
                question: 'What is the primary purpose of Express.js middleware functions?',
                options: [
                    'To connect directly to the database without controllers.',
                    'Functions that access req, res, and next to process requests in a pipeline.',
                    'To render HTML templates exclusively.',
                    'To replace Node.js core modules.'
                ],
                correctIndex: 1
            },
            {
                id: 'q2',
                question: 'Which HTTP status code indicates a resource was successfully created?',
                options: ['200', '201', '400', '403'],
                correctIndex: 1
            },
            {
                id: 'q3',
                question: 'Why should password or payment signatures be verified using timing-safe comparisons on the server?',
                options: [
                    'To reduce client JavaScript bundle size.',
                    'To prevent tampering and timing side-channel attacks.',
                    'To enable localStorage caching.',
                    'To avoid HTTPS requirements.'
                ],
                correctIndex: 1
            },
            {
                id: 'q4',
                question: 'Which React hook is primarily used for synchronizing a component with an external system or API?',
                options: ['useMemo', 'useEffect', 'useRef', 'useId'],
                correctIndex: 1
            },
            {
                id: 'q5',
                question: 'In RESTful APIs, which HTTP method is idempotent and typically used to update an existing resource?',
                options: ['POST', 'PUT', 'CONNECT', 'TRACE'],
                correctIndex: 1
            }
        ]
    },
    course_2: {
        title: 'Python for Data Science & AI Final Quiz',
        passingScore: 40,
        questions: [
            {
                id: 'q1',
                question: 'Which Python library provides fast n-dimensional array operations via vectorization?',
                options: ['Flask', 'NumPy', 'BeautifulSoup', 'Requests'],
                correctIndex: 1
            },
            {
                id: 'q2',
                question: 'Why do we split data into training and test sets before fitting a model?',
                options: [
                    'To evaluate generalization performance on unseen data.',
                    'To double the dataset size.',
                    'To eliminate missing values automatically.',
                    'To convert strings to integers.'
                ],
                correctIndex: 0
            },
            {
                id: 'q3',
                question: 'Which Pandas method returns summary statistics (count, mean, std, quartiles) for numeric columns?',
                options: ['df.info()', 'df.describe()', 'df.head()', 'df.merge()'],
                correctIndex: 1
            }
        ]
    },
    course_3: {
        title: 'UI/UX Design Masterclass Final Quiz',
        passingScore: 40,
        questions: [
            {
                id: 'q1',
                question: 'What is the minimum WCAG AA contrast ratio recommended for normal body text?',
                options: ['1.5:1', '3.0:1', '4.5:1', '10:1'],
                correctIndex: 2
            },
            {
                id: 'q2',
                question: 'Which CSS feature makes implementing Light and Dark themes across components straightforward?',
                options: ['CSS Custom Properties (Variables)', 'Inline HTML tables', 'Marquee tags', 'Document.write'],
                correctIndex: 0
            },
            {
                id: 'q3',
                question: 'What is the primary goal of visual hierarchy in UI design?',
                options: [
                    'Using as many font families as possible.',
                    'Guiding user attention to the most important actions and information first.',
                    'Hiding primary navigation behind popups.',
                    'Removing whitespace completely.'
                ],
                correctIndex: 1
            }
        ]
    },
    course_4: {
        title: 'Git, REST APIs & Cloud Launchpad Quiz',
        passingScore: 40,
        questions: [
            {
                id: 'q1',
                question: 'Which Git command switches to an existing branch or creates a new one safely?',
                options: ['git status', 'git switch -c <branch>', 'git clean -fd', 'git init'],
                correctIndex: 1
            },
            {
                id: 'q2',
                question: 'Which HTTP status code represents an unauthorized missing/invalid credential?',
                options: ['200 OK', '401 Unauthorized', '301 Moved', '204 No Content'],
                correctIndex: 1
            },
            {
                id: 'q3',
                question: 'Why should private environment variables stay out of version control?',
                options: [
                    'To reduce CSS file size.',
                    'To prevent credential leaks if a repository is shared or compromised.',
                    'To speed up browser caching.',
                    'To disable HTTPS.'
                ],
                correctIndex: 1
            }
        ]
    }
};

let catalogReady = false;
let inFlightSeedPromise = null;

function resetSeedState() {
    catalogReady = false;
    inFlightSeedPromise = null;
}

async function runStarterCatalogSeed() {
    if (String(process.env.SKIP_STARTER_SEED || '').toLowerCase() === 'true') {
        return { seeded: false, reason: 'skipped_by_env' };
    }
    const db = getDb();
    if (!db) {
        console.warn('Starter catalog check skipped: database not initialized.');
        return { seeded: false, reason: 'db_uninitialized' };
    }

    const metaRef = db.collection('settings').doc('catalogSeeded');
    let shouldSeed = true;

    if (typeof db.runTransaction === 'function') {
        shouldSeed = await db.runTransaction(async (tx) => {
            const metaDoc = await tx.get(metaRef);
            if (metaDoc.exists && metaDoc.data()?.status === 'completed') {
                return false;
            }
            if (!metaDoc.exists) {
                const existing = await db.collection('courses').limit(1).get();
                if (!existing.empty) {
                    const hasAnyStarter = await Promise.all(
                        STARTER_COURSES.map((c) => tx.get(db.collection('courses').doc(c.id)))
                    );
                    const partialStarter = hasAnyStarter.some((snap) => snap.exists);
                    if (!partialStarter) {
                        tx.set(metaRef, {
                            status: 'completed',
                            skippedManualCatalog: true,
                            seededAt: serverTimestamp(),
                            version: 1,
                        });
                        return false;
                    }
                }
            }
            tx.set(metaRef, { status: 'in_progress', updatedAt: serverTimestamp() }, { merge: true });
            return true;
        });
    } else {
        const metaDoc = await metaRef.get();
        if (metaDoc.exists && metaDoc.data()?.status === 'completed') {
            shouldSeed = false;
        }
    }

    if (!shouldSeed) {
        catalogReady = true;
        return { seeded: false, alreadyInitialized: true };
    }

    let createdCourses = 0;
    let createdQuizzes = 0;

    for (const course of STARTER_COURSES) {
        const { id, ...data } = course;
        const courseRef = db.collection('courses').doc(id);
        const snap = await courseRef.get();
        if (!snap.exists) {
            await courseRef.set({
                ...data,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            });
            createdCourses += 1;
        }
    }

    for (const [courseId, quiz] of Object.entries(STARTER_QUIZZES)) {
        const quizRef = db.collection('quizzes').doc(courseId);
        const qDoc = await quizRef.get();
        if (!qDoc.exists) {
            await quizRef.set({
                courseId,
                ...quiz,
                updatedAt: serverTimestamp(),
            });
            createdQuizzes += 1;
        }
    }

    await metaRef.set({
        status: 'completed',
        seededAt: serverTimestamp(),
        version: 1,
    }, { merge: true });

    catalogReady = true;
    console.info(`Starter catalog verified/seeded (courses created: ${createdCourses}, quizzes created: ${createdQuizzes}).`);
    return { seeded: true, createdCourses, createdQuizzes };
}

async function ensureStarterCatalog() {
    if (catalogReady) return { seeded: false, cached: true };
    if (inFlightSeedPromise) return inFlightSeedPromise;

    inFlightSeedPromise = runStarterCatalogSeed()
        .catch((error) => {
            console.warn('Starter catalog initialization failed (will retry on next request):', error.message);
            return { seeded: false, error: error.message };
        })
        .finally(() => {
            inFlightSeedPromise = null;
        });

    return inFlightSeedPromise;
}

module.exports = { STARTER_COURSES, STARTER_QUIZZES, ensureStarterCatalog, resetSeedState };
