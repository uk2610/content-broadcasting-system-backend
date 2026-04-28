const http = require("http");

const request = (method, path, body = null, token = null) => {
  return new Promise((resolve, reject) => {
    const url = new URL(path, "http://localhost:4000");
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        "Content-Type": "application/json"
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
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
};

(async () => {
  try {
    // Get tokens
    const teacher = await request("POST", "http://localhost:4000/api/auth/login", {
      email: "alice@example.com",
      password: "password123"
    });
    const principal = await request("POST", "http://localhost:4000/api/auth/login", {
      email: "bob@example.com",
      password: "password123"
    });
    
    const teacherToken = teacher.data.data.token;
    const principalToken = principal.data.data.token;
    
    // Create test image
    const fs = require("fs");
    const testImagePath = "test-image.png";
    const pngHeader = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const pngData = Buffer.alloc(100);
    fs.writeFileSync(testImagePath, Buffer.concat([pngHeader, pngData]));
    
    // Upload content
    const boundary = "----Boundary" + Date.now();
    let formBody = "";
    formBody += `--${boundary}\r\nContent-Disposition: form-data; name="title"\r\n\r\nTest Content\r\n`;
    formBody += `--${boundary}\r\nContent-Disposition: form-data; name="subject"\r\n\r\nmath\r\n`;
    formBody += `--${boundary}\r\nContent-Disposition: form-data; name="description"\r\n\r\nTest\r\n`;
    formBody += `--${boundary}\r\nContent-Disposition: form-data; name="start_time"\r\n\r\n${new Date().toISOString()}\r\n`;
    formBody += `--${boundary}\r\nContent-Disposition: form-data; name="end_time"\r\n\r\n${new Date(Date.now() + 3600000).toISOString()}\r\n`;
    formBody += `--${boundary}\r\nContent-Disposition: form-data; name="rotation_duration"\r\n\r\n300\r\n`;
    
    const fileContent = fs.readFileSync(testImagePath);
    formBody = Buffer.concat([
      Buffer.from(formBody),
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="test.png"\r\nContent-Type: image/png\r\n\r\n`),
      fileContent,
      Buffer.from(`\r\n--${boundary}--\r\n`)
    ]);
    
    // Upload
    const uploadUrl = new URL("http://localhost:4000/api/content/upload");
    const uploadOptions = {
      hostname: uploadUrl.hostname,
      port: uploadUrl.port,
      path: uploadUrl.pathname,
      method: "POST",
      headers: {
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Authorization": `Bearer ${teacherToken}`
      }
    };
    
    const uploadRes = await new Promise((resolve) => {
      const req = http.request(uploadOptions, (res) => {
        let data = "";
        res.on("data", (chunk) => { data += chunk; });
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(data) });
          } catch (e) {
            resolve({ status: res.statusCode, data: { raw: data } });
          }
        });
      });
      req.write(formBody);
      req.end();
    });
    
    console.log("\n=== ISOLATED APPROVAL TEST ===\n");
    console.log("1. Upload response:", uploadRes.status, uploadRes.data.data?.id);
    const contentId = uploadRes.data.data?.id;
    
    if (!contentId) {
      console.log("Upload failed, cannot continue");
      process.exit(1);
    }
    
    // Submit
    const submitRes = await request("POST", `http://localhost:4000/api/content/${contentId}/submit`, {}, teacherToken);
    console.log("2. Submit response:", submitRes.status, submitRes.data.message);
    
    // List review queue
    const reviewRes = await request("GET", "http://localhost:4000/api/content/review-queue", null, principalToken);
    console.log("3. Review queue:", reviewRes.status, reviewRes.data.data?.length, "items");
    if (reviewRes.data.data?.length > 0) {
      console.log("   - First item:", { id: reviewRes.data.data[0].id, status: reviewRes.data.data[0].status });
    }
    
    // Approve - THIS IS WHERE IT FAILS
    console.log("\n4. Attempting approval...");
    console.log("   - Content ID:", contentId);
    console.log("   - Principal token exists:", !!principalToken);
    
    const approveRes = await request(
      "POST",
      `http://localhost:4000/api/content/${contentId}/approve`,
      { reason: "Test" },
      principalToken
    );
    console.log("   - Approve response:", approveRes.status);
    console.log("   - Response:", approveRes.data);
    
    fs.unlinkSync(testImagePath);
  } catch (error) {
    console.error("Error:", error);
  }
  
  process.exit(0);
})();
