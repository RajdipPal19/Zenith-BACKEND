require("dotenv").config();
const mongoose = require("mongoose");

const mapLegacy = (role) =>
  role === "MAINTAINER" || role === "EXECUTOR" ? "MEMBER" : role;

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const col = mongoose.connection.collection("users");

  let updated = 0;
  let cleaned = 0;
  let skipped = 0;

  const cursor = col.find({});
  for await (const doc of cursor) {
    if (Array.isArray(doc.roles) && doc.roles.length) {
      if (doc.role !== undefined) {
        await col.updateOne({ _id: doc._id }, { $unset: { role: "" } });
        cleaned++;
      } else {
        skipped++;
      }
      continue;
    }

    const role = mapLegacy(doc.role || "MEMBER");
    await col.updateOne(
      { _id: doc._id },
      { $set: { roles: [role] }, $unset: { role: "" } }
    );
    updated++;
  }

  console.log(
    `Migration complete. Migrated: ${updated}, Cleaned legacy field: ${cleaned}, Already up-to-date: ${skipped}`
  );
  await mongoose.disconnect();
})().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
