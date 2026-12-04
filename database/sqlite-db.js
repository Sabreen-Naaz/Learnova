const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const DB_PATH = process.env.SQLITE_DB_PATH
  ? path.resolve(process.env.SQLITE_DB_PATH)
  : path.join(__dirname, 'learnova.db');

let dbInstance = null;

function getDb() {
  if (dbInstance) return dbInstance;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  dbInstance = new DatabaseSync(DB_PATH);
  dbInstance.exec('PRAGMA journal_mode = WAL;');
  dbInstance.exec('PRAGMA foreign_keys = ON;');
  initSchema(dbInstance);
  seedDatabase(dbInstance);
  return dbInstance;
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      username TEXT NOT NULL,
      avatar_id TEXT NOT NULL DEFAULT 'scholar-mage',
      avatar_outfit TEXT NOT NULL DEFAULT 'celestial-robe',
      avatar_accessory TEXT NOT NULL DEFAULT 'none',
      companion_type TEXT NOT NULL DEFAULT 'owl',
      companion_name TEXT NOT NULL DEFAULT 'Athena',
      xp INTEGER NOT NULL DEFAULT 0,
      crystals INTEGER NOT NULL DEFAULT 50,
      level INTEGER NOT NULL DEFAULT 1,
      streak_days INTEGER NOT NULL DEFAULT 1,
      last_active_date TEXT DEFAULT (date('now')),
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      privacy_mode TEXT NOT NULL DEFAULT 'private',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS preferences (
      id TEXT PRIMARY KEY,
      student_id TEXT UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      grade TEXT NOT NULL DEFAULT '9th Grade',
      country TEXT NOT NULL DEFAULT 'India',
      curriculum TEXT NOT NULL DEFAULT 'CBSE',
      preferred_language TEXT NOT NULL DEFAULT 'English',
      subjects TEXT NOT NULL DEFAULT '["Python Programming","Mathematics","Physics","Chemistry"]',
      interests TEXT NOT NULL DEFAULT '["Coding Quests","Interactive Simulations"]',
      experience_level TEXT NOT NULL DEFAULT 'beginner',
      preferred_activities TEXT NOT NULL DEFAULT '["challenges","simulations","detective"]',
      learning_goals TEXT NOT NULL DEFAULT 'Understand concepts deeply instead of memorising',
      explanation_depth TEXT NOT NULL DEFAULT 'simple',
      accessibility TEXT NOT NULL DEFAULT '{"reducedMotion":false,"highContrast":false,"largeText":false}',
      notifications_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS dynasties (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      realm_name TEXT NOT NULL,
      description TEXT NOT NULL,
      theme_color TEXT NOT NULL,
      banner_image TEXT NOT NULL,
      map_image TEXT,
      is_unlocked_default INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS topics (
      id TEXT PRIMARY KEY,
      dynasty_id TEXT NOT NULL REFERENCES dynasties(id) ON DELETE CASCADE,
      slug TEXT NOT NULL,
      region_name TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      objectives TEXT NOT NULL DEFAULT '[]',
      estimated_minutes INTEGER NOT NULL DEFAULT 4,
      difficulty TEXT NOT NULL DEFAULT 'beginner',
      map_x INTEGER NOT NULL DEFAULT 50,
      map_y INTEGER NOT NULL DEFAULT 50,
      is_boss INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS topic_prerequisites (
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      prerequisite_topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      PRIMARY KEY (topic_id, prerequisite_topic_id)
    );

    CREATE TABLE IF NOT EXISTS lessons (
      id TEXT PRIMARY KEY,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      concept_tag TEXT NOT NULL,
      explanation_simple TEXT NOT NULL,
      explanation_detailed TEXT NOT NULL,
      real_world_example TEXT NOT NULL,
      worked_example TEXT NOT NULL,
      visual_diagram_type TEXT DEFAULT 'code'
    );

    CREATE TABLE IF NOT EXISTS activities (
      id TEXT PRIMARY KEY,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      mode TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      xp_reward INTEGER NOT NULL DEFAULT 25,
      crystal_reward INTEGER NOT NULL DEFAULT 10
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      concept_name TEXT NOT NULL,
      question_type TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'beginner',
      prompt TEXT NOT NULL,
      code_snippet TEXT,
      options TEXT,
      hint TEXT NOT NULL,
      max_points INTEGER NOT NULL DEFAULT 10,
      is_boss_question INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS answer_keys (
      question_id TEXT PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE,
      correct_answer TEXT NOT NULL,
      acceptable_answers TEXT NOT NULL DEFAULT '[]',
      explanation TEXT NOT NULL,
      misconception_rules TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS assessment_attempts (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
      dynasty_id TEXT REFERENCES dynasties(id) ON DELETE SET NULL,
      assessment_type TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'beginner',
      total_questions INTEGER NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      score_percent REAL NOT NULL DEFAULT 0,
      xp_earned INTEGER NOT NULL DEFAULT 0,
      crystals_earned INTEGER NOT NULL DEFAULT 0,
      timed_seconds INTEGER,
      completed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_responses (
      id TEXT PRIMARY KEY,
      attempt_id TEXT REFERENCES assessment_attempts(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      concept_name TEXT NOT NULL,
      submitted_answer TEXT NOT NULL,
      is_correct INTEGER NOT NULL,
      is_partial INTEGER NOT NULL DEFAULT 0,
      points_earned INTEGER NOT NULL DEFAULT 0,
      error_category TEXT,
      response_time_ms INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS concept_progress (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      concept_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'not_explored',
      attempts_count INTEGER NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      mastery_score INTEGER NOT NULL DEFAULT 0,
      last_practiced_at TEXT,
      UNIQUE(student_id, topic_id, concept_name)
    );

    CREATE TABLE IF NOT EXISTS knowledge_dna_evidence (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      concept_name TEXT NOT NULL,
      evidence_type TEXT NOT NULL,
      delta_score INTEGER NOT NULL DEFAULT 0,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS detective_reports (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      student_answer TEXT NOT NULL,
      error_type TEXT NOT NULL,
      case_title TEXT NOT NULL,
      possible_misconception TEXT NOT NULL,
      why_it_happened TEXT NOT NULL,
      concept_explanation TEXT NOT NULL,
      clues TEXT NOT NULL DEFAULT '[]',
      follow_up_question_id TEXT REFERENCES questions(id) ON DELETE SET NULL,
      resolved INTEGER NOT NULL DEFAULT 0,
      student_reflection TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS revision_schedules (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      concept_name TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'beginner',
      reason TEXT NOT NULL,
      due_at TEXT NOT NULL,
      interval_days INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'pending',
      postponed_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS learning_resources (
      id TEXT PRIMARY KEY,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      source_name TEXT NOT NULL,
      summary TEXT NOT NULL,
      url TEXT
    );

    CREATE TABLE IF NOT EXISTS saved_resources (
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      resource_id TEXT NOT NULL REFERENCES learning_resources(id) ON DELETE CASCADE,
      saved_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (student_id, resource_id)
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      badge_icon TEXT NOT NULL,
      xp_reward INTEGER NOT NULL DEFAULT 50,
      crystal_reward INTEGER NOT NULL DEFAULT 25
    );

    CREATE TABLE IF NOT EXISTS student_achievements (
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      achievement_id TEXT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
      unlocked_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (student_id, achievement_id)
    );

    CREATE TABLE IF NOT EXISTS learning_history (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      title TEXT NOT NULL,
      topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
      details TEXT NOT NULL DEFAULT '{}',
      xp_delta INTEGER NOT NULL DEFAULT 0,
      crystal_delta INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS doubt_messages (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
      role TEXT NOT NULL,
      depth_mode TEXT NOT NULL DEFAULT 'simple',
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function seedDatabase(db) {
  const existingDynasty = db.prepare('SELECT COUNT(*) AS cnt FROM dynasties').get();
  if (existingDynasty && existingDynasty.cnt > 0) return;

  const insertSubject = db.prepare('INSERT INTO subjects (id, name, description, icon, sort_order) VALUES (?, ?, ?, ?, ?)');
  const subjects = [
    ['subj-python', 'Python Programming', 'Master coding logic, variables, loops, functions, and problem-solving.', 'code', 1],
    ['subj-math', 'Mathematics', 'Build unshakeable foundations in fractions, algebra, equations, and geometry.', 'calculator', 2],
    ['subj-physics', 'Physics', 'Explore motion, forces, gravity, and interactive universe mechanics.', 'atom', 3],
    ['subj-chemistry', 'Chemistry', 'Discover atomic structure, reactions, acids, bases, and molecular balance.', 'flask', 4],
    ['subj-algorithms', 'Algorithms & Logic', 'Sharpen computational thinking, patterns, and algorithmic puzzles.', 'sparkles', 5]
  ];
  for (const s of subjects) insertSubject.run(...s);

  const insertDynasty = db.prepare(`
    INSERT INTO dynasties (id, subject_id, slug, title, subtitle, realm_name, description, theme_color, banner_image, map_image, is_unlocked_default, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const dynasties = [
    [
      'dyn-python', 'subj-python', 'python-dynasty',
      'Python Dynasty', 'The Floating Code Archipelago', 'Realm of Syntax & Logic',
      'Sail across Syntax Village, Variable Valley, Data Crystal Cavern, Decision Castle, Loop Forest, and Function Tower.',
      '#22d3ee', '/assets/images/dynasty-coding.jpg', '/assets/images/python-kingdom-map.jpg', 1, 1
    ],
    [
      'dyn-math', 'subj-math', 'math-dynasty',
      'Mathematics Dynasty', 'Kingdom of Numbers', 'Citadel of Patterns & Proof',
      'Strengthen fractions, unlock algebraic secrets, conquer distribution traps, and master geometric theorems.',
      '#f59e0b', '/assets/images/dynasty-math.jpg', '/assets/images/sky-citadel.jpg', 1, 2
    ],
    [
      'dyn-physics', 'subj-physics', 'physics-dynasty',
      'Physics Dynasty', 'Force & Motion Kingdom', 'Observatory of Cosmic Laws',
      'Test speed, distance, inertia, and gravity inside live deterministic Parallel Universe simulations.',
      '#a855f7', '/assets/images/alchemy-lab.jpg', '/assets/images/alchemy-lab.jpg', 1, 3
    ],
    [
      'dyn-chemistry', 'subj-chemistry', 'chemistry-dynasty',
      'Chemistry Dynasty', 'Realm of Discovery', 'Sanctuary of Elements & Bonds',
      'Explore atoms, valency, acids & bases, and chemical equations through visual models.',
      '#10b981', '/assets/images/dynasty-science.jpg', '/assets/images/alchemy-lab.jpg', 1, 4
    ],
    [
      'dyn-algo', 'subj-algorithms', 'algorithms-dynasty',
      'Algorithms Dynasty', 'Dragon Spire of Logic', 'Sanctuary of Search & Order',
      'Decode patterns, optimize steps, and master searching and sorting with your AI companion.',
      '#38bdf8', '/assets/images/dynasty-algorithms.jpg', '/assets/images/magic-tome.jpg', 1, 5
    ]
  ];
  for (const d of dynasties) insertDynasty.run(...d);

  const insertTopic = db.prepare(`
    INSERT INTO topics (id, dynasty_id, slug, region_name, title, summary, objectives, estimated_minutes, difficulty, map_x, map_y, is_boss, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const topics = [
    // Python Dynasty mapped precisely to python-kingdom-map.jpg landmarks
    ['top-py-syntax', 'dyn-python', 'syntax-village', 'Syntax Village', 'Python Basics & Output',
      'Write your very first Python commands, understand print(), and distinguish text strings from raw commands.',
      JSON.stringify(['Understand what print() does', 'Distinguish quotation marks from syntax errors', 'Predict simple console output']),
      3, 'beginner', 21, 69, 0, 1],
    ['top-py-variables', 'dyn-python', 'variable-valley', 'Variable Valley', 'Variables & Reassignment',
      'Store values inside named containers, update them over time, and avoid mixing variable names with literal strings.',
      JSON.stringify(['Assign values with =', 'Distinguish print(age) from print("age")', 'Trace variable updates step by step']),
      4, 'beginner', 34, 38, 0, 2],
    ['top-py-datatypes', 'dyn-python', 'data-crystal-cavern', 'Data Crystal Cavern', 'Data Types & Expressions',
      'Discover integers, floats, strings, and booleans—and see why adding numbers behaves differently from joining text.',
      JSON.stringify(['Identify int, float, str, and bool', 'Predict + behavior on strings vs ints', 'Convert types safely with int() and str()']),
      4, 'beginner', 78, 68, 0, 3],
    ['top-py-decisions', 'dyn-python', 'decision-castle', 'Decision Castle', 'Conditionals (if / elif / else)',
      'Teach programs to choose different paths using comparisons, boolean checks, and indentation.',
      JSON.stringify(['Evaluate >, <, == comparisons', 'Trace if/elif/else branches', 'Spot indentation or = vs == bugs']),
      5, 'intermediate', 50, 36, 0, 4],
    ['top-py-loops', 'dyn-python', 'loop-forest', 'Loop Forest', 'For & While Loops',
      'Repeat actions cleanly without copy-pasting code, and trace range() bounds accurately.',
      JSON.stringify(['Trace for i in range(n)', 'Avoid off-by-one loop mistakes', 'Use accumulators inside loops']),
      5, 'intermediate', 19, 25, 0, 5],
    ['top-py-functions', 'dyn-python', 'function-tower', 'Function Tower', 'Functions & Return Values',
      'Bundle reusable spells into functions with parameters and understand return vs print.',
      JSON.stringify(['Define functions with def', 'Pass arguments to parameters', 'Distinguish return from print()']),
      5, 'intermediate', 82, 22, 0, 6],
    ['top-py-boss', 'dyn-python', 'python-boss', 'Crown Spire', 'Boss Battle: Citadel of Pythonia',
      'Combine variables, conditionals, loops, and functions to defeat the Citadel Boss and earn the Python Crest.',
      JSON.stringify(['Trace multi-concept Python snippets', 'Debug real logic flaws', 'Apply functions with loops and conditionals']),
      6, 'advanced', 50, 14, 1, 7],

    // Mathematics Dynasty
    ['top-math-fractions', 'dyn-math', 'fraction-falls', 'Fraction Falls', 'Fractions & Ratios',
      'Build rock-solid intuition for equivalent fractions, addition with common denominators, and ratios.',
      JSON.stringify(['Find common denominators', 'Simplify ratios cleanly', 'Spot numerator+denominator traps']),
      4, 'beginner', 24, 65, 0, 1],
    ['top-math-algebra', 'dyn-math', 'algebra-citadel', 'Algebra Citadel', 'Algebraic Expressions & Equations',
      'Master the distributive property, combine like terms, and solve linear equations step by step.',
      JSON.stringify(['Apply a(b + c) = ab + ac', 'Solve two-step linear equations', 'Avoid distribution & sign flips']),
      5, 'intermediate', 50, 38, 0, 2],
    ['top-math-geometry', 'dyn-math', 'geometry-bastion', 'Geometry Bastion', 'Angles, Triangles & Area',
      'Compute interior angles, triangle properties, and area formulas visually.',
      JSON.stringify(['Apply 180-degree triangle sum', 'Calculate area of triangles & rectangles', 'Reason about right triangles']),
      4, 'beginner', 76, 56, 0, 3],
    ['top-math-boss', 'dyn-math', 'math-boss', 'Grand Theorem Peak', 'Boss Battle: Sovereign of Numbers',
      'Combine fractions, algebra, and geometry to claim the Kingdom of Numbers mastery seal.',
      JSON.stringify(['Solve multi-step word problems', 'Verify algebraic solutions']),
      6, 'advanced', 50, 18, 1, 4],

    // Physics Dynasty
    ['top-phys-motion', 'dyn-physics', 'motion-meadow', 'Motion Meadow', 'Speed, Distance & Time',
      'Connect distance, speed, and time through intuitive real-world trips and live motion simulations.',
      JSON.stringify(['Use speed = distance / time', 'Convert units carefully', 'Compare constant vs changing speed']),
      4, 'beginner', 26, 60, 0, 1],
    ['top-phys-forces', 'dyn-physics', 'force-fortress', 'Force Fortress', 'Newton’s Laws & Acceleration',
      'Explore balanced vs unbalanced forces, inertia, and F = m × a.',
      JSON.stringify(['Distinguish mass from weight', 'Apply F = m * a', 'Explain inertia with examples']),
      5, 'intermediate', 55, 35, 0, 2],
    ['top-phys-boss', 'dyn-physics', 'physics-boss', 'Orbital Observatory', 'Boss Battle: Cosmic Motion Trial',
      'Apply motion and force principles together to guide a spacecraft safely.',
      JSON.stringify(['Combine kinematic and force equations']),
      5, 'advanced', 78, 24, 1, 3],

    // Chemistry Dynasty
    ['top-chem-atoms', 'dyn-chemistry', 'atom-oasis', 'Atom Oasis', 'Atoms, Elements & Valency',
      'Understand protons, electrons, shells, and why atoms form bonds.',
      JSON.stringify(['Identify atomic number vs mass number', 'Determine electron shells']),
      4, 'beginner', 30, 58, 0, 1],
    ['top-chem-reactions', 'dyn-chemistry', 'reaction-lab', 'Reaction Alchemist Lab', 'pH Scale & Chemical Balance',
      'Discover acids, bases, neutralization, and conservation of mass in equations.',
      JSON.stringify(['Classify pH values <7, 7, >7', 'Balance simple chemical equations']),
      4, 'intermediate', 68, 40, 0, 2],

    // Algorithms Dynasty
    ['top-algo-patterns', 'dyn-algo', 'pattern-peaks', 'Pattern Peaks', 'Sequences & Binary Thinking',
      'Train algorithmic intuition using number patterns, step counting, and binary halving.',
      JSON.stringify(['Spot linear vs exponential growth', 'Count steps in halving search']),
      4, 'beginner', 48, 45, 0, 1]
  ];
  for (const t of topics) insertTopic.run(...t);

  const insertPrereq = db.prepare('INSERT INTO topic_prerequisites (topic_id, prerequisite_topic_id) VALUES (?, ?)');
  const prereqs = [
    ['top-py-variables', 'top-py-syntax'],
    ['top-py-datatypes', 'top-py-variables'],
    ['top-py-decisions', 'top-py-datatypes'],
    ['top-py-loops', 'top-py-decisions'],
    ['top-py-functions', 'top-py-loops'],
    ['top-py-boss', 'top-py-variables'],
    ['top-py-boss', 'top-py-decisions'],
    ['top-py-boss', 'top-py-loops'],
    ['top-py-boss', 'top-py-functions'],
    ['top-math-algebra', 'top-math-fractions'],
    ['top-math-boss', 'top-math-algebra'],
    ['top-math-boss', 'top-math-geometry'],
    ['top-phys-forces', 'top-phys-motion'],
    ['top-phys-boss', 'top-phys-forces'],
    ['top-chem-reactions', 'top-chem-atoms']
  ];
  for (const p of prereqs) insertPrereq.run(...p);

  const insertLesson = db.prepare(`
    INSERT INTO lessons (id, topic_id, title, concept_tag, explanation_simple, explanation_detailed, real_world_example, worked_example, visual_diagram_type)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const lessons = [
    ['les-py-syntax', 'top-py-syntax', 'Speaking to Python with print()', 'Python Output',
      'In Python, print() displays whatever message or value you place inside the parentheses. Text messages (called strings) must sit inside quotes like "Hello!".',
      'The print() built-in function sends output to the screen. Quotation marks ("..." or \'...\') tell Python "treat these characters literally as text" rather than as a command or variable name.',
      'Think of print() like a megaphone: anything inside quotation marks is read out word for word.',
      'print("Hello Rahul!")\n# Output: Hello Rahul!', 'code'],
    ['les-py-variables', 'top-py-variables', 'Labeled Treasure Chests: Variables', 'Variables',
      'A variable is a named box that stores a value in memory. When you write age = 16, Python puts 16 inside the box labeled age. Updating it later replaces the old value inside the box.',
      'Assignment uses a single equals sign (=) to bind a name on the left to a value on the right. Crucially, print(age) opens the box and prints 16, whereas print("age") prints the literal word age because of the quotes!',
      'Imagine a locker labeled "score" with a sticky note inside. Erasing 10 and writing 25 updates what is inside without changing the locker name.',
      'coins = 50\ncoins = coins + 20\nprint(coins)\n# Step 1: coins is 50\n# Step 2: 50 + 20 = 70 stored back in coins\n# Output: 70', 'code'],
    ['les-py-datatypes', 'top-py-datatypes', 'Integers, Floats & Strings', 'Data Types',
      'Numbers without decimals are ints (16), decimals are floats (3.14), and text in quotes is a string ("16"). Even if "16" looks like a number, quotes make it text!',
      'Python is dynamically typed, meaning every value knows its type. Using + on two integers adds them mathematically (5 + 3 = 8), while using + on two strings glues them together ("5" + "3" = "53").',
      'Adding 2 apples + 3 apples gives 5 apples, but taping label "2" next to label "3" gives "23".',
      'a = "5"\nb = "3"\nprint(a + b)  # Output: 53\nprint(int(a) + int(b))  # Output: 8', 'code'],
    ['les-py-decisions', 'top-py-decisions', 'Branching Paths with if / elif / else', 'Conditionals',
      'Conditionals let your code make decisions. Python checks a True/False condition after if; if it is True, it runs the indented block underneath.',
      'Use == (double equals) to compare whether two values are equal, and single = to assign. Indentation (4 spaces) defines which lines belong inside the if branch.',
      'Like a castle gatekeeper: "If your key level >= 5, open the golden gate; else take the training bridge."',
      'xp = 85\nif xp >= 100:\n    print("Knight")\nelif xp >= 50:\n    print("Apprentice")\nelse:\n    print("Explorer")\n# Output: Apprentice', 'code'],
    ['les-py-loops', 'top-py-loops', 'Repeating Magic with Loops', 'Loops',
      'A for loop repeats a block of code for each item in a sequence. Remember: range(5) produces 0, 1, 2, 3, 4 — five numbers starting at 0 and stopping before 5!',
      'Loops eliminate repetitive code. range(start, stop) includes start and stops one step BEFORE stop. Accumulator variables like total = total + i keep a running sum across iterations.',
      'Like climbing 5 stairs numbered 0, 1, 2, 3, 4: you take 5 steps, stopping right before stair 5.',
      'total = 0\nfor i in range(1, 4):\n    total = total + i\nprint(total)\n# 1 + 2 + 3 = 6', 'code'],
    ['les-py-functions', 'top-py-functions', 'Reusable Spells: Functions', 'Functions',
      'A function packages steps under a name with def. Parameters act like input slots, and return hands the final result back to whoever called the function.',
      'A function without return gives back None, even if it printed something to the screen. Using return allows the caller to store or compute further with the answer.',
      'A vending machine takes coins (parameters), makes a snack, and returns the snack to your hand.',
      'def double(n):\n    return n * 2\n\nresult = double(7)\nprint(result)  # Output: 14', 'code'],
    ['les-math-fractions', 'top-math-fractions', 'Why Denominators Must Match', 'Fractions',
      'A fraction has a numerator (parts you have) over a denominator (size of each whole-piece). You can only add slices directly when the slices are the same size (common denominator)!',
      'A common misconception is adding numerators AND denominators across: 1/2 + 1/3 is NOT 2/5. Convert both to sixths: 3/6 + 2/6 = 5/6.',
      'Half a pizza plus a third of a pizza is clearly MORE than half a pizza—whereas 2/5 would be LESS than half!',
      '1/2 + 1/3 = 3/6 + 2/6 = (3 + 2)/6 = 5/6', 'math'],
    ['les-math-algebra', 'top-math-algebra', 'Expanding & Solving Equations', 'Algebra',
      'When a number sits outside parentheses, like 2(x + 3), it multiplies EVERY term inside: 2 × x AND 2 × 3, giving 2x + 6.',
      'The distributive law a(b + c) = ab + ac prevents leaving the second term untouched (a very common slip is writing 2x + 3). To solve an equation, perform the exact same inverse operation on both sides.',
      'Ordering 2 combo boxes that each hold 1 burger and 3 fries gives 2 burgers AND 6 fries!',
      '2(x + 3) = 14\n2x + 6 = 14\n2x = 8\nx = 4', 'math'],
    ['les-math-geometry', 'top-math-geometry', 'Triangle Angles & Area', 'Geometry',
      'Every flat triangle’s three interior angles always add up to exactly 180°. Its area is half of base × height.',
      'Because a triangle is half of a parallelogram with the same base and height, Area = 1/2 × base × height. Missing the 1/2 is the classic area mistake.',
      'Cut any rectangular sandwich diagonally in half and you get two equal right triangles!',
      'Triangle angles: 50° + 60° + ? = 180° => 70°', 'math'],
    ['les-phys-motion', 'top-phys-motion', 'Speed, Distance & Time', 'Kinematics',
      'Speed measures how much distance is covered each second or hour: Speed = Distance ÷ Time. Rearranging gives Distance = Speed × Time.',
      'Always verify unit consistency (km/h with hours, or m/s with seconds) before multiplying or dividing.',
      'Traveling at 60 km/h for 2.5 hours covers 60 × 2.5 = 150 km.',
      'd = 120 m, t = 8 s\nspeed = 120 / 8 = 15 m/s', 'physics'],
    ['les-phys-forces', 'top-phys-forces', 'Newton’s Second Law (F = m × a)', 'Forces',
      'Acceleration happens when net force is non-zero. Larger mass needs more force for the same acceleration: F = m × a.',
      'If net force is zero, an object keeps its current velocity (either resting or moving steadily). Acceleration (m/s²) is Force (N) divided by Mass (kg).',
      'Pushing an empty shopping cart accelerates it much faster than pushing a loaded cart with the same push!',
      'm = 4 kg, a = 3 m/s²\nF = 4 × 3 = 12 N', 'physics'],
    ['les-chem-atoms', 'top-chem-atoms', 'Inside the Atom', 'Atomic Structure',
      'An atom’s identity comes from its protons (atomic number). Neutral atoms have equal numbers of protons (+) and electrons (-).',
      'Electrons fill shells in order (2, 8, 8...). The outermost shell electrons (valence electrons) govern how an element reacts.',
      'Carbon has 6 protons, so its electron shells are 2 in the inner ring and 4 in the outer ring.',
      'Oxygen (Atomic #8): 2 inner + 6 outer electrons', 'chemistry'],
    ['les-chem-reactions', 'top-chem-reactions', 'The pH Scale & Balancing', 'Acids & Bases',
      'The pH scale runs from 0 to 14: below 7 is acidic, 7 is neutral (pure water), and above 7 is basic/alkaline.',
      'Mixing an acid and a base moves the solution toward neutral pH 7 (neutralization). In chemical equations, atoms on both sides must balance.',
      'Lemon juice (~pH 2) is acidic, pure water is 7, and soap solution (~pH 10) is basic.',
      '2H₂ + O₂ -> 2H₂O (4 H and 2 O on each side)', 'chemistry'],
    ['les-algo-patterns', 'top-algo-patterns', 'Power of Halving (Binary Search)', 'Algorithms',
      'Instead of checking 1,000 sorted pages one by one, checking the middle page cuts the remaining search in half every step!',
      'With binary search on N sorted items, the maximum steps needed is about log₂(N). On 64 items, at most 7 checks are needed instead of 64.',
      'Opening a dictionary right in the middle immediately eliminates half the book!',
      '100 -> 50 -> 25 -> 12 -> 6 -> 3 -> 1 (7 steps!)', 'code']
  ];
  for (const l of lessons) insertLesson.run(...l);

  const insertActivity = db.prepare(`
    INSERT INTO activities (id, topic_id, mode, title, description, xp_reward, crystal_reward)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const allTopics = db.prepare('SELECT id, title, is_boss FROM topics').all();
  for (const t of allTopics) {
    if (t.is_boss) {
      insertActivity.run(`act-${t.id}-boss`, t.id, 'boss', `Boss Challenge: ${t.title}`, 'Apply multiple concepts together to unlock the Dynasty Seal.', 80, 35);
    } else {
      insertActivity.run(`act-${t.id}-learn`, t.id, 'learn_first', `Learn First: ${t.title}`, 'Step-by-step guided concept intro + quick understanding check.', 25, 10);
      insertActivity.run(`act-${t.id}-challenge`, t.id, 'challenge', `Mission Challenge: ${t.title}`, 'Interactive multi-format practice missions with instant feedback.', 40, 15);
      insertActivity.run(`act-${t.id}-detective`, t.id, 'detective', `Detective Case: ${t.title}`, 'Investigate subtle misconceptions and solve mystery clues.', 45, 20);
      insertActivity.run(`act-${t.id}-explore`, t.id, 'explore', `Parallel Universe: ${t.title}`, 'Experiment with live what-if scenarios in the simulator.', 30, 12);
    }
  }

  const insertQuestion = db.prepare(`
    INSERT INTO questions (id, topic_id, concept_name, question_type, difficulty, prompt, code_snippet, options, hint, max_points, is_boss_question)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertKey = db.prepare(`
    INSERT INTO answer_keys (question_id, correct_answer, acceptable_answers, explanation, misconception_rules)
    VALUES (?, ?, ?, ?, ?)
  `);

  const qBank = [
    // Python Syntax
    {
      id: 'q-py-syn-1', topic: 'top-py-syntax', concept: 'Python Output', type: 'mcq', diff: 'beginner',
      prompt: 'MISSION 01: What do you think this Python code will display?',
      code: 'print("Hello Rahul!")',
      options: ['Hello Rahul!', 'print Hello Rahul', 'Error', '"Hello Rahul!"'],
      hint: 'print() outputs the text inside the quotation marks—without showing the quotes themselves.',
      answer: 'Hello Rahul!', accept: ['Hello Rahul!'],
      explain: 'Python’s print() function displays the string content inside the quotes: Hello Rahul!',
      rules: [
        { match: '"Hello Rahul!"', errorType: 'Misinterpretation of Syntax', misconception: 'You may be thinking Python prints the quotation marks too.', why: 'Quotation marks tell Python where text begins and ends—they are delimiters, not part of the printed text.' },
        { match: 'print Hello Rahul', errorType: 'Conceptual Misunderstanding', misconception: 'You may be reading print as part of the output text.', why: 'print() is the command instructing Python to display what is inside.' }
      ]
    },
    {
      id: 'q-py-syn-2', topic: 'top-py-syntax', concept: 'Basic Syntax', type: 'true_false', diff: 'beginner',
      prompt: 'True or False: In Python, writing print(Hello) without quotes around Hello works if Hello is meant to be plain text.',
      code: 'print(Hello)',
      options: ['True', 'False'],
      hint: 'Without quotes, Python looks for a variable named Hello.',
      answer: 'False', accept: ['False', 'false'],
      explain: 'False! Without quotation marks, Python treats Hello as a variable name and raises a NameError if it was never defined.',
      rules: [
        { match: 'True', errorType: 'Syntax Rule Slip', misconception: 'You may be assuming Python treats bare words as text.', why: 'Plain text (strings) must always be wrapped in single or double quotes.' }
      ]
    },
    {
      id: 'q-py-syn-3', topic: 'top-py-syntax', concept: 'Basic Syntax', type: 'fill_blank', diff: 'intermediate',
      prompt: 'Complete the command so Python displays Welcome to Learnova:',
      code: '____("Welcome to Learnova")',
      options: null,
      hint: 'What 5-letter Python function sends text to the console?',
      answer: 'print', accept: ['print', 'print()'],
      explain: 'The built-in print() function writes output to the screen.',
      rules: [
        { match: 'echo', errorType: 'Language Transfer Confusion', misconception: 'You may be recalling shell/PHP syntax (echo) instead of Python.', why: 'In Python, console output uses print(), not echo or console.log.' }
      ]
    },

    // Python Variables (includes the exact Rahul scenario!)
    {
      id: 'q-py-var-1', topic: 'top-py-variables', concept: 'Variables', type: 'code_output', diff: 'beginner',
      prompt: 'What will this Python code display?',
      code: 'age = 16\nprint("age")',
      options: ['16', 'age', 'age = 16', 'Error'],
      hint: 'Look carefully: which part of print("age") is inside quotation marks?',
      answer: 'age', accept: ['age', '"age"'],
      explain: 'Because "age" is inside quotation marks, Python treats it as literal text and prints the word age—not the number 16 stored in the variable age!',
      rules: [
        { match: '16', errorType: 'Variable vs String Confusion', misconception: 'You may be confusing a variable name with literal text inside quotation marks.', why: 'Putting quotes around "age" hides the variable and tells Python to print the letters a-g-e literally. To print 16, write print(age) without quotes.' }
      ]
    },
    {
      id: 'q-py-var-2', topic: 'top-py-variables', concept: 'Variables', type: 'code_output', diff: 'beginner',
      prompt: 'Now trace this version without quotes around age. What is printed?',
      code: 'age = 16\nprint(age)',
      options: ['16', 'age', 'Error', '0'],
      hint: 'No quotes around age means Python looks inside the age box.',
      answer: '16', accept: ['16'],
      explain: 'Without quotes, print(age) looks up the variable age and prints its stored value: 16.',
      rules: [
        { match: 'age', errorType: 'Variable Lookup Confusion', misconception: 'You may be reading print(age) as printing the letters "age".', why: 'Without quotes, Python evaluates the variable name and outputs the stored value 16.' }
      ]
    },
    {
      id: 'q-py-var-3', topic: 'top-py-variables', concept: 'Variable Reassignment', type: 'numerical', diff: 'intermediate',
      prompt: 'Trace how the coins variable updates. What number will be printed?',
      code: 'coins = 50\ncoins = coins + 20\nprint(coins)',
      options: ['50', '20', '70', 'Error'],
      hint: 'First compute the right side (50 + 20), then store it back into coins.',
      answer: '70', accept: ['70'],
      explain: 'Python evaluates coins + 20 using the old value (50 + 20 = 70), then assigns 70 back into coins.',
      rules: [
        { match: '50', errorType: 'Reassignment Oversight', misconception: 'You may be assuming variables keep their first assigned value forever.', why: 'In Python, = updates the variable with the newly computed right-hand value.' },
        { match: '20', errorType: 'Partial Evaluation Error', misconception: 'You may be reading only the + 20 part instead of adding to the existing 50.', why: 'coins = coins + 20 adds 20 onto the previous 50.' }
      ]
    },
    {
      id: 'q-py-var-4', topic: 'top-py-variables', concept: 'Variable Reassignment', type: 'code_output', diff: 'intermediate',
      prompt: 'What is the final output when score changes?',
      code: 'score = 10\nscore = 25\nprint(score)',
      options: ['10', '25', '35', '10 25'],
      hint: 'Assigning 25 replaces 10 inside score (it does not add them).',
      answer: '25', accept: ['25'],
      explain: 'Assigning score = 25 overwrites the previous value 10, so print(score) displays 25.',
      rules: [
        { match: '35', errorType: 'Assignment vs Addition Confusion', misconception: 'You may be adding 10 and 25 together.', why: 'score = 25 replaces the old value unless you write score = score + 25.' }
      ]
    },

    // Python Data Types
    {
      id: 'q-py-dt-1', topic: 'top-py-datatypes', concept: 'Data Types', type: 'code_output', diff: 'beginner',
      prompt: 'What does this code print?',
      code: 'x = "4"\ny = "2"\nprint(x + y)',
      options: ['6', '42', '"42"', 'Error'],
      hint: 'Notice the quotation marks around "4" and "2"! They are strings, not integers.',
      answer: '42', accept: ['42'],
      explain: 'Because "4" and "2" are strings, + concatenates (joins) them side by side to produce "42".',
      rules: [
        { match: '6', errorType: 'Type Confusion (str vs int)', misconception: 'You may be treating "4" and "2" as numbers instead of text strings.', why: 'Quotes turn digits into strings, so + joins text ("4" + "2" = "42") rather than adding.' }
      ]
    },
    {
      id: 'q-py-dt-2', topic: 'top-py-datatypes', concept: 'Type Conversion', type: 'mcq', diff: 'intermediate',
      prompt: 'Which expression turns the string "15" into an integer you can do math with?',
      code: 'text_num = "15"',
      options: ['int(text_num)', 'str(text_num)', 'num(text_num)', 'float_text(15)'],
      hint: 'Integer in Python is abbreviated to 3 letters.',
      answer: 'int(text_num)', accept: ['int(text_num)'],
      explain: 'int("15") converts the string "15" into the integer 15.',
      rules: [
        { match: 'str(text_num)', errorType: 'Inverse Function Confusion', misconception: 'You may have mixed up converting TO a string vs FROM a string.', why: 'str() turns values into text, while int() turns valid text or floats into integers.' }
      ]
    },
    {
      id: 'q-py-dt-3', topic: 'top-py-datatypes', concept: 'Data Types', type: 'matching', diff: 'beginner',
      prompt: 'Which data type does 3.14 belong to in Python?',
      code: 'pi = 3.14\nprint(type(pi))',
      options: ['float', 'int', 'str', 'bool'],
      hint: 'Numbers with a decimal point are floating-point numbers.',
      answer: 'float', accept: ['float', "<class 'float'>"],
      explain: 'Any number written with a decimal point in Python has type float.',
      rules: [
        { match: 'int', errorType: 'Numeric Type Slip', misconception: 'You may be classifying all numbers as integers.', why: 'Whole numbers are int, while numbers with decimal points are float.' }
      ]
    },

    // Python Decisions
    {
      id: 'q-py-dec-1', topic: 'top-py-decisions', concept: 'Conditionals', type: 'code_output', diff: 'beginner',
      prompt: 'What will Decision Castle print?',
      code: 'level = 8\nif level >= 10:\n    print("Master")\nelif level >= 5:\n    print("Knight")\nelse:\n    print("Novice")',
      options: ['Master', 'Knight', 'Novice', 'Knight Novice'],
      hint: 'Check conditions from top to bottom and stop at the FIRST True branch.',
      answer: 'Knight', accept: ['Knight'],
      explain: '8 >= 10 is False, so Python checks elif 8 >= 5, which is True, printing Knight and skipping else.',
      rules: [
        { match: 'Master', errorType: 'Comparison Operator Slip', misconception: 'You may have misread >= 10 or checked the wrong variable.', why: '8 is less than 10, so the first if condition is False.' }
      ]
    },
    {
      id: 'q-py-dec-2', topic: 'top-py-decisions', concept: 'Equality Operator', type: 'debugging', diff: 'intermediate',
      prompt: 'Spot the bug in this conditional check!',
      code: 'key = "gold"\nif key = "gold":\n    print("Gate opened!")',
      options: ['Uses = instead of == in the if condition', 'Missing quotes around gold', 'print needs semicolon', 'No bug'],
      hint: 'One equals sign assigns; two equals signs compare.',
      answer: 'Uses = instead of == in the if condition', accept: ['Uses = instead of == in the if condition', '=='],
      explain: 'In Python, comparing two values requires == (double equals). Using = inside if causes a SyntaxError.',
      rules: [
        { match: 'No bug', errorType: 'Operator Confusion (= vs ==)', misconception: 'You may be treating = as a comparison just like in math.', why: 'In Python, = assigns a value whereas == tests equality.' }
      ]
    },

    // Python Loops
    {
      id: 'q-py-loop-1', topic: 'top-py-loops', concept: 'For Loops', type: 'code_output', diff: 'beginner',
      prompt: 'What numbers does range(3) print?',
      code: 'for i in range(3):\n    print(i)',
      options: ['0, 1, 2', '1, 2, 3', '0, 1, 2, 3', '1, 2'],
      hint: 'Python starts counting from 0 and stops BEFORE the number inside range().',
      answer: '0, 1, 2', accept: ['0, 1, 2', '0 1 2', '0\n1\n2'],
      explain: 'range(3) generates 3 integers starting from 0: 0, 1, and 2 (stopping before 3).',
      rules: [
        { match: '1, 2, 3', errorType: 'Off-by-One / Start Index Error', misconception: 'You may be assuming range(3) starts at 1 and includes 3.', why: 'Python’s range(n) always starts at 0 by default and excludes n.' },
        { match: '0, 1, 2, 3', errorType: 'Inclusive Bound Error', misconception: 'You may be including the stop value 3.', why: 'The stop value in range(stop) is exclusive—it stops at stop - 1.' }
      ]
    },
    {
      id: 'q-py-loop-2', topic: 'top-py-loops', concept: 'Loop Accumulators', type: 'numerical', diff: 'intermediate',
      prompt: 'What is printed at the end of this loop?',
      code: 'total = 0\nfor n in [2, 4, 6]:\n    total = total + n\nprint(total)',
      options: ['12', '6', '10', '0'],
      hint: 'Add 2, then 4, then 6 into total.',
      answer: '12', accept: ['12'],
      explain: 'total accumulates 0 + 2 = 2, then 2 + 4 = 6, then 6 + 6 = 12.',
      rules: [
        { match: '6', errorType: 'Loop Overwrite Confusion', misconception: 'You may be thinking total only keeps the last item 6.', why: 'total = total + n adds onto the previous total on every iteration.' }
      ]
    },

    // Python Functions
    {
      id: 'q-py-fn-1', topic: 'top-py-functions', concept: 'Functions & Return', type: 'code_output', diff: 'intermediate',
      prompt: 'What will this function call display?',
      code: 'def boost(x):\n    return x + 5\n\nprint(boost(10))',
      options: ['15', '10', '5', 'None'],
      hint: '10 is passed into x, then x + 5 is returned and printed.',
      answer: '15', accept: ['15'],
      explain: 'Calling boost(10) sets x = 10 and returns 10 + 5 = 15, which print() displays.',
      rules: [
        { match: 'None', errorType: 'Return vs Print Confusion', misconception: 'You may think functions always return None.', why: 'Because this function explicitly uses return x + 5, it hands back 15.' }
      ]
    },

    // Python Boss
    {
      id: 'q-py-boss-1', topic: 'top-py-boss', concept: 'Boss Synthesis', type: 'code_output', diff: 'advanced',
      prompt: 'BOSS TRIAL 1: Trace this combined spell carefully. What is printed?',
      code: 'def power(n):\n    if n % 2 == 0:\n        return n * 2\n    return n + 1\n\ntotal = 0\nfor k in [2, 3]:\n    total = total + power(k)\nprint(total)',
      options: ['8', '7', '10', '6'],
      hint: 'For k=2 (even), power(2) returns 4. For k=3 (odd), power(3) returns 4. Add them!',
      answer: '8', accept: ['8'],
      explain: 'power(2) -> 2*2 = 4. power(3) -> 3+1 = 4. total = 4 + 4 = 8.',
      rules: [
        { match: '7', errorType: 'Modulo Condition Slip', misconception: 'You may have treated 3 as even or skipped the +1 branch.', why: '3 % 2 is 1 (not 0), so power(3) skips the if and returns 3 + 1 = 4.' }
      ]
    },
    {
      id: 'q-py-boss-2', topic: 'top-py-boss', concept: 'Boss Synthesis', type: 'scenario', diff: 'advanced',
      prompt: 'BOSS TRIAL 2: You want a counter starting at 100 that subtracts 15 three times. Which value remains?',
      code: 'hp = 100\nfor step in range(3):\n    hp = hp - 15\nprint(hp)',
      options: ['55', '70', '85', '40'],
      hint: 'range(3) runs 3 times: 100 - 15 - 15 - 15.',
      answer: '55', accept: ['55'],
      explain: 'Subtracting 15 three times reduces 100 by 45, leaving 55.',
      rules: []
    },

    // Mathematics: Fractions
    {
      id: 'q-math-frac-1', topic: 'top-math-fractions', concept: 'Adding Fractions', type: 'mcq', diff: 'beginner',
      prompt: 'What is 1/2 + 1/3?',
      code: null,
      options: ['5/6', '2/5', '2/6', '3/5'],
      hint: 'Rewrite both fractions with a common denominator of 6 before adding.',
      answer: '5/6', accept: ['5/6'],
      explain: '1/2 = 3/6 and 1/3 = 2/6. Adding the sixths gives (3 + 2)/6 = 5/6.',
      rules: [
        { match: '2/5', errorType: 'Denominator Addition Misconception', misconception: 'You may be adding numerators together (1+1) and denominators together (2+3).', why: 'Denominators show piece size, not piece count! You must convert to equal-sized sixths first: 3/6 + 2/6 = 5/6.' }
      ]
    },
    {
      id: 'q-math-frac-2', topic: 'top-math-fractions', concept: 'Ratios', type: 'short_answer', diff: 'beginner',
      prompt: 'Simplify the ratio 12 : 18 to its simplest form (write as a:b).',
      code: null,
      options: ['2:3', '3:4', '4:6', '6:9'],
      hint: 'Divide both numbers by their greatest common factor (6).',
      answer: '2:3', accept: ['2:3', '2 : 3'],
      explain: 'Dividing both 12 and 18 by 6 simplifies 12:18 to 2:3.',
      rules: [
        { match: '6:9', errorType: 'Incomplete Simplification', misconception: 'You divided by 2, which is right, but it can simplify further!', why: '6 and 9 still share a factor of 3, giving 2:3.' }
      ]
    },

    // Mathematics: Algebra (Distributive property 2(x+3) error from prompt!)
    {
      id: 'q-math-alg-1', topic: 'top-math-algebra', concept: 'Distributive Property', type: 'short_answer', diff: 'beginner',
      prompt: 'Expand the algebraic expression: 2(x + 3)',
      code: '2(x + 3) = ?',
      options: ['2x + 6', '2x + 3', 'x + 6', '5x'],
      hint: 'Multiply 2 by BOTH x and 3 inside the parentheses.',
      answer: '2x + 6', accept: ['2x + 6', '2x+6'],
      explain: 'By the distributive property, 2 multiplies both x and 3: 2·x + 2·3 = 2x + 6.',
      rules: [
        { match: '2x + 3', errorType: 'Distribution Error', misconception: 'You may have multiplied 2 by x but forgotten to also multiply 2 by 3.', why: 'Parentheses act like a group package: everything inside (both x and 3) gets multiplied by 2, giving 2x + 6.' },
        { match: '2x+3', errorType: 'Distribution Error', misconception: 'You may have multiplied 2 by x but forgotten to also multiply 2 by 3.', why: 'Parentheses act like a group package: everything inside (both x and 3) gets multiplied by 2, giving 2x + 6.' }
      ]
    },
    {
      id: 'q-math-alg-2', topic: 'top-math-algebra', concept: 'Linear Equations', type: 'numerical', diff: 'intermediate',
      prompt: 'Solve for x in the equation: 3x - 4 = 11',
      code: '3x - 4 = 11',
      options: ['5', '3', '7', '15'],
      hint: 'First add 4 to both sides, then divide by 3.',
      answer: '5', accept: ['5', 'x=5', 'x = 5'],
      explain: 'Adding 4 to both sides gives 3x = 15. Dividing by 3 gives x = 5.',
      rules: [
        { match: '3', errorType: 'Sign Inversion Slip', misconception: 'You may have subtracted 4 from 11 instead of adding 4.', why: 'To undo - 4, add + 4 to both sides: 11 + 4 = 15, not 7.' }
      ]
    },

    // Mathematics: Geometry & Boss
    {
      id: 'q-math-geo-1', topic: 'top-math-geometry', concept: 'Triangle Angles', type: 'numerical', diff: 'beginner',
      prompt: 'Two angles in a triangle measure 45° and 65°. What is the third angle (in degrees)?',
      code: null,
      options: ['70', '80', '60', '90'],
      hint: 'All three interior angles in a triangle sum to 180°.',
      answer: '70', accept: ['70', '70°'],
      explain: '180 - (45 + 65) = 180 - 110 = 70°.',
      rules: [
        { match: '80', errorType: 'Arithmetic Slip', misconception: 'Check your addition of 45 + 65 carefully.', why: '45 + 65 = 110 (not 100), so 180 - 110 = 70°.' }
      ]
    },
    {
      id: 'q-math-boss-1', topic: 'top-math-boss', concept: 'Algebra & Fractions', type: 'numerical', diff: 'advanced',
      prompt: 'BOSS TRIAL: Solve for x if (x / 2) + 3 = 8',
      code: '(x / 2) + 3 = 8',
      options: ['10', '5', '2.5', '16'],
      hint: 'Subtract 3 from both sides first, then multiply by 2.',
      answer: '10', accept: ['10'],
      explain: 'x / 2 = 5, so multiplying both sides by 2 yields x = 10.',
      rules: []
    },

    // Physics
    {
      id: 'q-phys-mot-1', topic: 'top-phys-motion', concept: 'Speed & Distance', type: 'numerical', diff: 'beginner',
      prompt: 'A sky-ship travels 180 km in 3 hours at constant speed. What is its speed in km/h?',
      code: 'Distance = 180 km, Time = 3 hours',
      options: ['60', '540', '90', '45'],
      hint: 'Speed = Distance ÷ Time.',
      answer: '60', accept: ['60', '60 km/h'],
      explain: 'Speed = 180 km ÷ 3 h = 60 km/h.',
      rules: [
        { match: '540', errorType: 'Formula Inversion', misconception: 'You multiplied Distance × Time instead of dividing.', why: 'Speed is distance per unit time, so divide 180 by 3.' }
      ]
    },
    {
      id: 'q-phys-frc-1', topic: 'top-phys-forces', concept: 'Newton Second Law', type: 'numerical', diff: 'intermediate',
      prompt: 'A 5 kg crystal cart accelerates at 4 m/s². What net force (in Newtons) acts on it?',
      code: 'F = m × a',
      options: ['20', '9', '1.25', '16'],
      hint: 'Multiply mass (5 kg) by acceleration (4 m/s²).',
      answer: '20', accept: ['20', '20 N'],
      explain: 'Using F = m × a: 5 kg × 4 m/s² = 20 N.',
      rules: [
        { match: '9', errorType: 'Formula Confusion', misconception: 'You added m + a instead of multiplying.', why: 'Force is the product m × a, not the sum.' }
      ]
    },
    {
      id: 'q-phys-boss-1', topic: 'top-phys-boss', concept: 'Kinematics & Force', type: 'scenario', diff: 'advanced',
      prompt: 'BOSS TRIAL: If net force on a moving spacecraft becomes 0 N in deep space, what happens?',
      code: null,
      options: ['It continues moving at constant speed in a straight line', 'It immediately stops', 'It slows down steadily to zero', 'It speeds up'],
      hint: 'Recall Newton’s First Law (inertia) when zero net force acts.',
      answer: 'It continues moving at constant speed in a straight line', accept: ['It continues moving at constant speed in a straight line'],
      explain: 'With zero net force and no friction in space, inertia keeps its velocity constant.',
      rules: []
    },

    // Chemistry
    {
      id: 'q-chem-atom-1', topic: 'top-chem-atoms', concept: 'Atomic Number', type: 'mcq', diff: 'beginner',
      prompt: 'Which subatomic particle defines the atomic number of an element?',
      code: null,
      options: ['Protons', 'Neutrons', 'Valence electrons only', 'Molecules'],
      hint: 'Located in the nucleus with a positive charge.',
      answer: 'Protons', accept: ['Protons'],
      explain: 'The number of protons in the nucleus uniquely identifies every element.',
      rules: []
    },
    {
      id: 'q-chem-rxn-1', topic: 'top-chem-reactions', concept: 'pH Scale', type: 'mcq', diff: 'intermediate',
      prompt: 'A solution has pH 3. How should we classify it?',
      code: 'pH = 3',
      options: ['Acidic', 'Neutral', 'Basic / Alkaline', 'Salt crystal'],
      hint: 'pH 7 is neutral; numbers below 7 are acidic.',
      answer: 'Acidic', accept: ['Acidic'],
      explain: 'Solutions with pH < 7 are acidic; pH = 7 is neutral; pH > 7 is basic.',
      rules: []
    },

    // Algorithms
    {
      id: 'q-algo-pat-1', topic: 'top-algo-patterns', concept: 'Binary Search', type: 'numerical', diff: 'beginner',
      prompt: 'Using binary search (halving each step) on 16 sorted scrolls, at most how many checks are needed?',
      code: '16 -> 8 -> 4 -> 2 -> 1',
      options: ['5', '16', '8', '2'],
      hint: 'Count how many times you can halve 16 down to 1.',
      answer: '5', accept: ['5', '4'],
      explain: 'Checking middle of 16 -> 8 -> 4 -> 2 -> 1 takes at most 5 comparisons (or 4 halvings + final check).',
      rules: []
    }
  ];

  for (const q of qBank) {
    insertQuestion.run(
      q.id, q.topic, q.concept, q.type, q.diff, q.prompt, q.code,
      q.options ? JSON.stringify(q.options) : null, q.hint, q.max_points || 10, q.topic.includes('boss') ? 1 : 0
    );
    insertKey.run(
      q.id, q.answer, JSON.stringify(q.accept), q.explain, JSON.stringify(q.rules)
    );
  }

  // Learning Resources
  const insertResource = db.prepare('INSERT INTO learning_resources (id, topic_id, title, resource_type, source_name, summary, url) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const resources = [
    ['res-py-var-1', 'top-py-variables', 'Python Official Docs: Informal Introduction (Variables)', 'reference', 'Python.org Documentation', 'Clear explanation of assigning values and working with numbers and strings.', 'https://docs.python.org/3/tutorial/introduction.html'],
    ['res-py-loop-1', 'top-py-loops', 'Python Tutorial: for Statements & range()', 'concept_guide', 'Python.org Documentation', 'Official walkthrough of iterating over sequences and range() bounds.', 'https://docs.python.org/3/tutorial/controlflow.html'],
    ['res-math-alg-1', 'top-math-algebra', 'Distributive Property Visual Guide', 'worked_examples', 'NCERT / Khan Reference', 'Step-by-step expansion models using area boxes for a(b + c).', 'https://www.khanacademy.org/math/algebra'],
    ['res-phys-mot-1', 'top-phys-motion', 'Kinematics: Speed, Distance & Time Lab', 'simulation_guide', 'PhET & NCERT Physics', 'Explore how changing velocity changes distance over time.', 'https://phet.colorado.edu/']
  ];
  for (const r of resources) insertResource.run(...r);

  // Achievements
  const insertAch = db.prepare('INSERT INTO achievements (id, title, description, badge_icon, xp_reward, crystal_reward) VALUES (?, ?, ?, ?, ?, ?)');
  const achievements = [
    ['ach-first-spark', 'First Portal Spark', 'Complete your first learning mission in any Dynasty.', 'sparkles', 40, 20],
    ['ach-wise-detective', 'Wise Detective', 'Investigate and resolve your first AI Knowledge Detective mystery.', 'search', 60, 30],
    ['ach-universe-explorer', 'Parallel Explorer', 'Run an interactive World A vs World B simulation.', 'orbit', 50, 25],
    ['ach-future-keeper', 'Promise to Future Self', 'Complete a scheduled Future Self revision challenge.', 'clock', 65, 35],
    ['ach-boss-slayer', 'Citadel Conqueror', 'Defeat a Dynasty Boss Challenge with understanding.', 'crown', 120, 60]
  ];
  for (const a of achievements) insertAch.run(...a);

  // Seed Demo Student: Rahul (matches the story in the prompt!)
  const rahulId = '11111111-1111-4111-8111-111111111111';
  const passwordHash = bcrypt.hashSync('Learnova123!', 10);
  db.prepare(`
    INSERT INTO profiles (id, email, password_hash, username, avatar_id, avatar_outfit, avatar_accessory, companion_type, companion_name, xp, crystals, level, streak_days, onboarding_completed)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(rahulId, 'rahul@learnova.edu', passwordHash, 'Rahul', 'starlight-scholar', 'astral-cloak', 'detective-lens', 'owl', 'Hoot', 185, 95, 2, 4);

  db.prepare(`
    INSERT INTO preferences (id, student_id, grade, country, curriculum, preferred_language, subjects, interests, experience_level, preferred_activities, learning_goals, explanation_depth)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(), rahulId, '9th Grade', 'India', 'CBSE', 'English',
    JSON.stringify(['Python Programming', 'Mathematics', 'Physics', 'Chemistry']),
    JSON.stringify(['Coding Quests', 'Interactive Simulations', 'Mystery Cases']),
    'beginner',
    JSON.stringify(['challenges', 'detective', 'simulations']),
    'Master Python fundamentals and algebra without rote memorisation',
    'simple'
  );

  // Pre-seed Rahul's Knowledge DNA progression + 1 active Detective Case + 1 due Future Self revision
  const insertProgress = db.prepare(`
    INSERT INTO concept_progress (id, student_id, topic_id, concept_name, status, attempts_count, correct_count, mastery_score, last_practiced_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '-1 day'))
  `);
  insertProgress.run(crypto.randomUUID(), rahulId, 'top-py-syntax', 'Python Output', 'demonstrating', 3, 3, 92);
  insertProgress.run(crypto.randomUUID(), rahulId, 'top-py-syntax', 'Basic Syntax', 'demonstrating', 2, 2, 85);
  insertProgress.run(crypto.randomUUID(), rahulId, 'top-py-variables', 'Variables', 'needs_practice', 3, 1, 45);
  insertProgress.run(crypto.randomUUID(), rahulId, 'top-py-datatypes', 'Data Types', 'not_assessed', 0, 0, 0);
  insertProgress.run(crypto.randomUUID(), rahulId, 'top-math-fractions', 'Adding Fractions', 'developing', 2, 1, 60);

  db.prepare(`
    INSERT INTO knowledge_dna_evidence (id, student_id, topic_id, concept_name, evidence_type, delta_score, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', '-1 day'))
  `).run(crypto.randomUUID(), rahulId, 'top-py-syntax', 'Python Output', 'practice', 35, 'Demonstrated clean understanding of print() strings',);

  db.prepare(`
    INSERT INTO detective_reports (id, student_id, question_id, topic_id, student_answer, error_type, case_title, possible_misconception, why_it_happened, concept_explanation, clues, follow_up_question_id, resolved)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(
    'det-rahul-01', rahulId, 'q-py-var-1', 'top-py-variables', '16',
    'Variable vs String Confusion',
    'The Mystery of the Quoted Value',
    'Rahul may be confusing a variable name with literal text inside quotation marks.',
    'Because "age" is wrapped in quotation marks, Python prints the literal word age rather than looking up the number 16.',
    'Without quotes, print(age) opens the variable box and outputs 16. With quotes, print("age") prints the letters a-g-e.',
    JSON.stringify([
      'Clue 1: Look carefully inside print("age") — do you see quotation marks around age?',
      'Clue 2: In Python, anything inside "..." is treated as literal text, ignoring variable boxes!'
    ]),
    'q-py-var-2'
  );

  db.prepare(`
    INSERT INTO revision_schedules (id, student_id, topic_id, concept_name, difficulty, reason, due_at, interval_days, status)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now', '-2 hours'), 2, 'pending')
  `).run(
    'rev-rahul-01', rahulId, 'top-py-variables', 'Variable Reassignment', 'intermediate',
    'Let us check whether you can apply variable updates in a fresh coin-collector scenario!'
  );

  db.prepare(`
    INSERT INTO student_achievements (student_id, achievement_id) VALUES (?, ?)
  `).run(rahulId, 'ach-first-spark');

  db.prepare(`
    INSERT INTO learning_history (id, student_id, event_type, title, topic_id, details, xp_delta, crystal_delta, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '-1 day'))
  `).run(
    crypto.randomUUID(), rahulId, 'mission_completed',
    'Completed Syntax Village: Mission 01', 'top-py-syntax',
    JSON.stringify({ score: 100 }), 40, 20
  );
}

if (require.main === module) {
  getDb();
  console.log('LEARNOVA SQLite database initialized and seeded at:', DB_PATH);
}

module.exports = { getDb, DB_PATH };
