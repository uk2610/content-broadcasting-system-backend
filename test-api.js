const http = require("http");

const BASE_URL = "http://localhost:4000";
let authToken = null;
let teacherId = "550e8400-e29b-41d4-a716-446655440001";

const request = (method, path, body = null, token = null) => {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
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

    if (body) {
      req.write(JSON.stringify(body));
    }

    req.end();
  });
};

const runTests = async () => {
  console.log("\n=== TESTING CONTENT BROADCASTING API ===\n");

  try {
    console.log("1. Health check:");
    const health = await request("GET", "/api/health");
    console.log(`   Status: ${health.status}`, health.data);

    console.log("\n2. Register (Teacher):");
    const registerRes = await request("POST", "/api/auth/register", {
      name: "Charlie Teacher",
      email: "charlie@example.com",
      password: "StrongPass123",
      role: "teacher"
    });
    console.log(`   Status: ${registerRes.status}`);
    if (registerRes.status === 201) {
      console.log(`   ✅ Registered: ${registerRes.data.data?.email}`);
    } else {
      console.log(`   Error:`, registerRes.data);
    }

    console.log("\n3. Login:");
    const loginRes = await request("POST", "/api/auth/login", {
      email: "alice@example.com",
      password: "password123"
    });
    console.log(`   Status: ${loginRes.status}`);
    if (loginRes.data.data?.token) {
      authToken = loginRes.data.data.token;
      teacherId = loginRes.data.data.user.id;
      console.log(`   ✅ Token obtained for ${loginRes.data.data.user.email}`);
    } else {
      console.log(`   Error:`, loginRes.data);
    }

    console.log("\n4. List my content:");
    const listRes = await request("GET", "/api/content/mine", null, authToken);
    console.log(`   Status: ${listRes.status}`);
    if (listRes.status === 200) {
      console.log(`   ✅ Found ${listRes.data.data?.length || 0} content items`);
    } else {
      console.log(`   Error:`, listRes.data);
    }

    console.log("\n5. Get live content:");
    const liveRes = await request("GET", `/api/content/live/${teacherId}`);
    console.log(`   Status: ${liveRes.status}`);
    if (liveRes.status === 200) {
      console.log(`   ✅ Live content response received`);
      console.log(`   Subjects available: ${liveRes.data.data?.subjects?.length || 0}`);
      if (liveRes.data.data?.message) {
        console.log(`   Message: ${liveRes.data.data.message}`);
      }
    } else {
      console.log(`   Error:`, liveRes.data);
    }

    console.log("\n6. List review queue (Principal):");
    const reviewRes = await request("GET", "/api/content/review-queue", null, authToken);
    console.log(`   Status: ${reviewRes.status}`);
    if (reviewRes.status === 200) {
      console.log(`   ✅ Review queue retrieved`);
    } else if (reviewRes.status === 403) {
      console.log(`   Expected: 403 Forbidden (not a principal)`);
    } else {
      console.log(`   Error:`, reviewRes.data);
    }

    console.log("\n✅ Tests completed!");
  } catch (error) {
    console.error("❌ Test error:", error.message);
  }

  process.exit(0);
};

runTests();
