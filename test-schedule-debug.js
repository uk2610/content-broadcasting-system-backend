const http = require("http");
const fs = require("fs");
const path = require("path");

const request = (method, path, body = null, token = null, boundary = null) => {
  return new Promise((resolve, reject) => {
    const url = new URL(path, "http://localhost:4000");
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

  for (const [key, value] of Object.entries(fields)) {
    body += `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="${key}"\r\n\r\n`;
    body += `${value}\r\n`;
  }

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

(async () => {
  try {
    // Login
    const teacherLogin = await request("POST", "http://localhost:4000/api/auth/login", {
      email: "alice@example.com",
      password: "password123"
    });
    const teacherToken = teacherLogin.data.data.token;
    const teacherId = teacherLogin.data.data.user.id;
    
    // Create image
    const testImagePath = path.join(__dirname, "test-image-debug.png");
    const pngHeader = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const pngData = Buffer.alloc(100);
    fs.writeFileSync(testImagePath, Buffer.concat([pngHeader, pngData]));
    
    // Upload content
    const uploadFields = {
      title: "Test Content",
      subject: "math",
      description: "Test",
      start_time: new Date().toISOString(),
      end_time: new Date(Date.now() + 3600000).toISOString(),
      rotation_duration: "300"
    };
    const { body: formBody, boundary } = createFormData(uploadFields, testImagePath);
    
    const uploadRes = await request("POST", "http://localhost:4000/api/content/upload", formBody, teacherToken, boundary);
    const contentId = uploadRes.data.data?.id;
    console.log("1. Content uploaded:", contentId);
    
    // Submit for review
    const submitRes = await request("POST", `http://localhost:4000/api/content/${contentId}/submit`, {}, teacherToken);
    console.log("2. Submitted for review");
    
    // Approve (as principal)
    const principalLogin = await request("POST", "http://localhost:4000/api/auth/login", {
      email: "bob@example.com",
      password: "password123"
    });
    const principalToken = principalLogin.data.data.token;
    
    const approveRes = await request("POST", `http://localhost:4000/api/content/${contentId}/approve`, { reason: "OK" }, principalToken);
    console.log("3. Content approved");
    
    // Create slot
    const slotRes = await request("POST", "http://localhost:4000/api/schedule/slots", {
      subject: "math",
      rotation_duration_seconds: 300
    }, teacherToken);
    const slotId = slotRes.data.data?.id;
    console.log("4. Slot created:", slotId);
    
    // Try to schedule - WITH DETAILED ERROR
    console.log("\n5. Attempting to add content to schedule...");
    console.log("   Slot ID:", slotId);
    console.log("   Content ID:", contentId);
    
    const scheduleRes = await request("POST", `http://localhost:4000/api/schedule/slots/${slotId}/schedule`, {
      content_ids: [contentId]
    }, teacherToken);
    
    console.log("   Response status:", scheduleRes.status);
    console.log("   Response data:", JSON.stringify(scheduleRes.data, null, 2));
    
    // Clean up
    fs.unlinkSync(testImagePath);
  } catch (error) {
    console.error("Error:", error);
  }
  
  process.exit(0);
})();
