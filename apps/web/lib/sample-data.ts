import type { Book } from "./types";

// Sample data so every screen can be built and shown before the
// Supabase tables exist. The signed-in viewer is "savannah".
export const SAMPLE_VIEWER_ID = "u_savannah";

export const sampleBooks: Book[] = [
  {
    id: "ember-road",
    title: "The Ember Road",
    description:
      "A caravan of misfits escorts a sealed wagon across the Ashfall Reach.",
    system: "5e",
    status: "ACTIVE",
    timezone: "America/Los_Angeles",
    cover: "oxblood",
    viewerRole: "DM",
    members: [
      { userId: "u_savannah", username: "savannah", role: "DM", recordingConsent: true },
      { userId: "u_jaz", username: "jaz", characterName: "Thorn", role: "PLAYER", recordingConsent: true },
      { userId: "u_mika", username: "mika", characterName: "Sister Wren", role: "PLAYER", recordingConsent: true },
      { userId: "u_dev", username: "devon", characterName: "Pip Underbough", role: "PLAYER", recordingConsent: false },
    ],
    sessions: [
      {
        id: "s3",
        sessionNumber: 3,
        title: "The Toll at Cinder Bridge",
        status: "SCHEDULED",
        scheduledAt: "2026-12-19T03:00:00Z",
        dmNotes: [],
        contributions: [],
      },
      {
        id: "s2",
        sessionNumber: 2,
        title: "What the Wagon Holds",
        status: "DONE",
        startedAt: "2026-12-05T03:00:00Z",
        recap: {
          tldr: "The party fought off ash wolves at the Gilded Kettle, and Pip picked the wagon's first lock. Inside was a second, older lock, and a voice asking politely to be let out.",
          keyEvents: [
            { timestampMs: 540000, text: "Ash wolves attack the Gilded Kettle stables." },
            { timestampMs: 3120000, text: "Thorn bargains with the innkeeper for a night's shelter." },
            { timestampMs: 6900000, text: "Pip opens the outer lock on the sealed wagon." },
            { timestampMs: 7260000, text: "A voice inside the wagon speaks for the first time." },
          ],
          quotes: [
            { speakerLabel: "Thorn", text: "I check the door for traps. Then I check the traps for doors.", timestampMs: 4472000 },
            { speakerLabel: "Sister Wren", text: "We are not opening the talking box before breakfast.", timestampMs: 7300000 },
          ],
          npcs: ["Marda, keeper of the Gilded Kettle", "The Voice in the wagon"],
          places: ["The Gilded Kettle", "Ashfall Reach"],
          loot: ["Wolf-tooth charm", "Marda's spare key ring"],
          openThreads: [
            "Who sealed the wagon, and why two locks?",
            "Marda recognised the caravan's seal.",
          ],
          aiTake: "A cozy tavern brawl that ended on a perfect cliffhanger. Pip remains a menace to locked things everywhere.",
        },
        dmNotes: [
          { id: "d1", text: "Lovely session. The Voice was meant to stay quiet until the bridge, but Pip rolled a 19 and earned it.", revealed: true },
          { id: "d2", text: "Next time: bring index cards for the toll riddle, and decide what Marda knows.", revealed: true },
          { id: "d3", text: "Secret: Marda is the one who sold the second lock. She will follow the caravan.", revealed: false },
        ],
        contributions: [
          { id: "c1", authorId: "u_jaz", text: "Thorn does not trust the innkeeper. She knew the seal before we showed it.", visibility: "ALL", hiddenByDm: false, createdAt: "2026-12-05T06:42:00Z" },
          { id: "c2", authorId: "u_mika", text: "Wren kept the wolf-tooth charm. I want to ask the Voice one question next session.", visibility: "ALL", hiddenByDm: false, createdAt: "2026-12-05T07:05:00Z", editedAt: "2026-12-05T07:20:00Z" },
          { id: "c3", authorId: "u_dev", text: "Pip pocketed the spare key ring. Please do not tell the others yet.", visibility: "DM_ONLY", hiddenByDm: false, createdAt: "2026-12-05T07:11:00Z" },
        ],
      },
      {
        id: "s1",
        sessionNumber: 1,
        title: "Hired at the Crossroads",
        status: "DONE",
        startedAt: "2026-11-21T03:00:00Z",
        recap: {
          tldr: "Four strangers took a job guarding a sealed wagon, no questions asked. By nightfall they had many questions.",
          keyEvents: [
            { timestampMs: 300000, text: "The caravan master hires the party at the crossroads." },
            { timestampMs: 5400000, text: "First camp. Something scratches inside the wagon." },
          ],
          quotes: [
            { speakerLabel: "Pip Underbough", text: "No questions asked is my favourite kind of job.", timestampMs: 900000 },
          ],
          npcs: ["Caravan master Oswin"],
          places: ["The Crossroads"],
          loot: ["Advance pay: 20 gold each"],
          openThreads: ["What is in the wagon?"],
          aiTake: "A classic start. Everyone agreed not to ask questions, then asked them all.",
        },
        dmNotes: [
          { id: "d4", text: "Session zero went long, so we started late. Good table chemistry already.", revealed: true },
        ],
        contributions: [],
      },
    ],
    pages: [
      { id: "p1", type: "LORE", title: "Marda", summary: "Keeper of the Gilded Kettle. Knows more than she says.", tags: ["NPC"] },
      { id: "p2", type: "LORE", title: "The Gilded Kettle", summary: "A roadside tavern at the edge of the Ashfall Reach.", tags: ["Place"] },
      { id: "p3", type: "FREEFORM", title: "Quote wall", summary: "The best things said at the table.", tags: [] },
    ],
  },
  {
    id: "saltmarsh-nights",
    title: "Saltmarsh Nights",
    description: "Smugglers, sea fog, and a haunted house on the cliff.",
    system: "5e",
    status: "ACTIVE",
    timezone: "America/Los_Angeles",
    cover: "moss",
    viewerRole: "PLAYER",
    members: [
      { userId: "u_jaz", username: "jaz", role: "DM", recordingConsent: true },
      { userId: "u_savannah", username: "savannah", characterName: "Mira", role: "PLAYER", recordingConsent: true },
      { userId: "u_mika", username: "mika", characterName: "Old Tam", role: "PLAYER", recordingConsent: true },
    ],
    sessions: [
      {
        id: "s2",
        sessionNumber: 2,
        title: "The Cellar Door",
        status: "REVIEW",
        startedAt: "2026-12-10T03:00:00Z",
        dmNotes: [],
        contributions: [
          { id: "c1", authorId: "u_savannah", text: "Mira thinks the lights in the cellar are signals, not ghosts.", visibility: "ALL", hiddenByDm: false, createdAt: "2026-12-10T06:30:00Z" },
        ],
      },
      {
        id: "s1",
        sessionNumber: 1,
        title: "Fog on the Harbour",
        status: "DONE",
        startedAt: "2026-11-26T03:00:00Z",
        recap: {
          tldr: "The party arrived in Saltmarsh and took the council's coin to look into the old house on the cliff.",
          keyEvents: [{ timestampMs: 1200000, text: "The council offers a reward for clearing the haunted house." }],
          quotes: [{ speakerLabel: "Old Tam", text: "Ghosts do not need lanterns.", timestampMs: 4000000 }],
          npcs: ["Councillor Anders"],
          places: ["Saltmarsh", "The house on the cliff"],
          loot: [],
          openThreads: ["Who lights the lanterns at night?"],
          aiTake: "Moody and slow in the best way. Old Tam is already the party's conscience.",
        },
        dmNotes: [{ id: "d1", text: "Thanks for a great first night. Bring rope next time.", revealed: true }],
        contributions: [],
      },
    ],
    pages: [
      { id: "p1", type: "LORE", title: "Saltmarsh", summary: "A fishing town with more secrets than boats.", tags: ["Place"] },
    ],
  },
  {
    id: "hollow-crown",
    title: "The Hollow Crown",
    description: "A finished campaign about a kingdom with no king.",
    system: "PF2e",
    status: "COMPLETED",
    timezone: "America/Los_Angeles",
    cover: "wood",
    viewerRole: "PLAYER",
    members: [
      { userId: "u_mika", username: "mika", role: "DM", recordingConsent: true },
      { userId: "u_savannah", username: "savannah", characterName: "Brannoch", role: "PLAYER", recordingConsent: true },
    ],
    sessions: [],
    pages: [],
  },
  {
    id: "starfall",
    title: "Starfall Expedition",
    description: "On pause until spring.",
    system: "5e",
    status: "HIATUS",
    timezone: "America/Los_Angeles",
    cover: "clay",
    viewerRole: "DM",
    members: [
      { userId: "u_savannah", username: "savannah", role: "DM", recordingConsent: true },
      { userId: "u_dev", username: "devon", characterName: "Quill", role: "PLAYER", recordingConsent: true },
    ],
    sessions: [],
    pages: [],
  },
];
