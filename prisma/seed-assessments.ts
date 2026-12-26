process.env.SEED_SKIP_MAIN = "1";

async function main() {
  const { prisma, seedAssessmentTracks } = await import("./seed");
  try {
    await seedAssessmentTracks();
    console.log("Assessment tracks seeded.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
