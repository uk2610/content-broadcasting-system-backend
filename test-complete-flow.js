const http = require("http");
const fs = require("fs");
const path = require("path");

const BASE_URL = "http://localhost:4000";
let teacherToken = null;
let principalToken = null;
let teacherId = null;
let contentId = null;
let slotId = null;

const request = (method, path, body = null, token = null, boundary = null) => {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        "Content-Type": boundary 
          ? `multipart/form-data; boundary=${boundary}`
          : "application/json"
      }
    };

    if (token) {
      options.headers.Authorization = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        try {
          const parsed = data ? JSON.parse(data) : {};
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, data: { raw: data } });
        }
      });
    });

    req.on("error", reject);

    if (body) {
      if (boundary) {
        // Body is already a Buffer for form data
        if (typeof body === "string") {
          req.write(body);
        } else {
          req.write(body);
        }
      } else {
        req.write(JSON.stringify(body));
      }
    }

    req.end();
  });
};

const createFormData = (fields, filePath) => {
  const boundary = "----FormBoundary" + Date.now();
  let body = "";

  // Add fields
  for (const [key, value] of Object.entries(fields)) {
    body += `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="${key}"\r\n\r\n`;
    body += `${value}\r\n`;
  }

  // Add file if provided
  if (filePath && fs.existsSync(filePath)) {
    const fileContent = fs.readFileSync(filePath);
    body += `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="file"; filename="${path.basename(filePath)}"\r\n`;
    body += `Content-Type: image/png\r\n\r\n`;
    body = Buffer.concat([
      Buffer.from(body),
      fileContent,
      Buffer.from(`\r\n--${boundary}--\r\n`)
    ]);
  } else {
    body += `--${boundary}--\r\n`;
    body = Buffer.from(body);
  }

  return { body, boundary };
};

const runTests = async () => {
  console.log("\n=== CONTENT BROADCASTING SYSTEM - COMPLETE WORKFLOW TEST ===\n");

  try {
    // 1. Login as Teacher
    console.log("STEP 1: Teacher Login");
    const loginTeacher = await request("POST", "/api/auth/login", {
      email: "alice@example.com",
      password: "password123"
    });
    if (loginTeacher.status !== 200) {
      console.log("   ❌ Failed:", loginTeacher.data.message);
      throw new Error("Teacher login failed");
    }
    teacherToken = loginTeacher.data.data.token;
    teacherId = loginTeacher.data.data.user.id;
    console.log(`   ✅ Logged in as teacher: ${teacherId}`);

    // 2. Login as Principal
    console.log("\nSTEP 2: Principal Login");
    const loginPrincipal = await request("POST", "/api/auth/login", {
      email: "bob@example.com",
      password: "password123"
    });
    if (loginPrincipal.status !== 200) {
      console.log("   ❌ Failed:", loginPrincipal.data.message);
      throw new Error("Principal login failed");
    }
    principalToken = loginPrincipal.data.data.token;
    console.log(`   ✅ Logged in as principal`);

    // 3. Create test image file
    console.log("\nSTEP 3: Create Test Image");
    const testImagePath = path.join(__dirname, "test-image.png");
    const pngHeader = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const pngData = Buffer.alloc(100);
    fs.writeFileSync(testImagePath, Buffer.concat([pngHeader, pngData]));
    console.log(`   ✅ Created test image: ${testImagePath}`);

    // 4. Upload Content
    console.log("\nSTEP 4: Teacher Uploads Content");
    const uploadFields = {
      title: "Introduction to Mathematics",
      subject: "math",
      description: "Comprehensive intro to math concepts",
      start_time: new Date().toISOString(),
      end_time: new Date(Date.now() + 7200000).toISOString(),
      rotation_duration: "300"
    };
    const { body: formBody, boundary } = createFormData(uploadFields, testImagePath);
    
    const uploadRes = await request(
      "POST",
      "/api/content/upload",
      formBody,
      teacherToken,
      boundary
    );
    if (uploadRes.status !== 201) {
      console.log("   ⚠️  Upload status:", uploadRes.status, uploadRes.data?.message || uploadRes.data);
    } else {
      contentId = uploadRes.data.data?.id;
      console.log(`   ✅ Content uploaded: ${contentId}`);
    }
    // Clean up
    fs.unlinkSync(testImagePath);

    // 5. List teacher's content
    console.log("\nSTEP 5: List Teacher's Content");
    const listContent = await request("GET", "/api/content/mine", null, teacherToken);
    if (listContent.status === 200) {
      console.log(`   ✅ Found ${listContent.data.data?.length || 0} content items`);
      if (listContent.data.data?.length > 0 && !contentId) {
        contentId = listContent.data.data[0].id;
      }
    } else {
      console.log("   ❌ Failed:", listContent.data?.message);
    }

    // 6. Submit content for review (if we have contentId)
    if (contentId) {
      console.log(`\nSTEP 6: Submit Content for Review`);
      const submitRes = await request(
        "POST",
        `/api/content/${contentId}/submit`,
        {},
        teacherToken
      );
      if (submitRes.status === 200 || submitRes.status === 201) {
        console.log(`   ✅ Content submitted for review`);
      } else {
        console.log(`   ⚠️  Submit status: ${submitRes.status}`, submitRes.data?.message);
      }

      // 7. Get review queue (as principal)
      console.log("\nSTEP 7: Principal Reviews Queue");
      const reviewQueue = await request("GET", "/api/content/review-queue", null, principalToken);
      if (reviewQueue.status === 200) {
        console.log(`   ✅ Review queue has ${reviewQueue.data.data?.length || 0} items`);
      } else {
        console.log(`   ❌ Failed:`, reviewQueue.data?.message);
      }

      // 8. Approve content (as principal)
      console.log(`\nSTEP 8: Principal Approves Content`);
      const approveRes = await request(
        "POST",
        `/api/content/${contentId}/approve`,
        { reason: "Great content quality" },
        principalToken
      );
      if (approveRes.status === 200 || approveRes.status === 201) {
        console.log(`   ✅ Content approved`);
      } else {
        console.log(`   ⚠️  Approval status: ${approveRes.status}`, approveRes.data?.message);
      }
    }

    // 9. Create content slot
    console.log("\nSTEP 9: Create Content Slot");
    const slotRes = await request(
      "POST",
      "/api/schedule/slots",
      {
        subject: "math",
        time_slot: "09:00-10:00",
        max_duration: 300
      },
      teacherToken
    );
    if (slotRes.status === 201 || slotRes.status === 200) {
      slotId = slotRes.data.data?.id;
      console.log(`   ✅ Slot created: ${slotId}`);
    } else {
      console.log(`   ⚠️  Slot creation status: ${slotRes.status}`, slotRes.data?.message);
    }

    // 10. List slots
    console.log("\nSTEP 10: List Content Slots");
    const listSlots = await request("GET", "/api/schedule/slots", null, teacherToken);
    if (listSlots.status === 200) {
      console.log(`   ✅ Found ${listSlots.data.data?.length || 0} slots`);
      if (listSlots.data.data?.length > 0 && !slotId) {
        slotId = listSlots.data.data[0].id;
      }
    } else {
      console.log(`   ❌ Failed:`, listSlots.data?.message);
    }

    // 11. Add content to schedule
    if (contentId && slotId) {
      console.log(`\nSTEP 11: Add Content to Schedule`);
      const scheduleRes = await request(
        "POST",
        `/api/schedule/slots/${slotId}/schedule`,
        { content_ids: [contentId] },
        teacherToken
      );
      if (scheduleRes.status === 201 || scheduleRes.status === 200) {
        const count = Array.isArray(scheduleRes.data?.data) ? scheduleRes.data.data.length : 0;
        console.log(`   ✅ Content added to schedule (${count} items)`);
      } else {
        console.log(`   ⚠️  Schedule status: ${scheduleRes.status}`, scheduleRes.data?.message);
        if (scheduleRes.data?.details) {
          console.log(`   Details:`, scheduleRes.data.details);
        }
      }
    }

    // 12. Get live content rotation
    console.log(`\nSTEP 12: Get Live Content (Rotation)`);
    const liveRes = await request("GET", `/api/content/live/${teacherId}`);
    if (liveRes.status === 200) {
      const subjects = liveRes.data.data?.subjects || [];
      console.log(`   ✅ Live content retrieved`);
      console.log(`   Subjects available: ${subjects.length}`);
      if (liveRes.data.data?.message) {
        console.log(`   Message: ${liveRes.data.data.message}`);
      }
      subjects.forEach(subj => {
        console.log(`      - ${subj.subject}: active ${subj.activeContent?.title || "(none)"}`);
        if (subj.activeContent) {
          console.log(`         • ${subj.activeContent.title} (duration: ${subj.activeContent.rotationDurationSeconds}s)`);
        }
      });
    } else {
      console.log(`   ❌ Failed:`, liveRes.data?.message);
    }

    console.log("\n" + "=".repeat(50));
    console.log("✅ COMPLETE WORKFLOW TEST FINISHED");
    console.log("=".repeat(50));

  } catch (error) {
    console.error("\n❌ Test error:", error.message);
    console.error(error.stack);
  }

  process.exit(0);
};

runTests();
