const http = require("http");

const request = (method, path, body = null, token = null) => {
  return new Promise((resolve, reject) => {
    const url = new URL(path, "http://localhost:4000");
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: { "Content-Type": "application/json" }
    };
    if (token) options.headers.Authorization = `Bearer ${token}`;
    
    const req = http.request(options, (res) => {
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
    req.on("error", reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
};

(async () => {
  try {
    const teacher = await request("POST", "http://localhost:4000/api/auth/login", {
      email: "alice@example.com",
      password: "password123"
    });
    const token = teacher.data.data.token;
    const teacherId = teacher.data.data.user.id;
    
    console.log("Teacher ID:", teacherId);
    
    console.log("\n1. Create slot:");
    const createRes = await request("POST", "http://localhost:4000/api/schedule/slots", {
      subject: "math",
      rotation_duration_seconds: 300
    }, token);
    console.log("   Status:", createRes.status);
    console.log("   Slot ID:", createRes.data.data?.id);
    
    console.log("\n2. List slots:");
    const listRes = await request("GET", "http://localhost:4000/api/schedule/slots", null, token);
    console.log("   Status:", listRes.status);
    console.log("   Slots:", listRes.data.data);
    console.log("   Response:", JSON.stringify(listRes.data, null, 2));
    
  } catch (error) {
    console.error("Error:", error);
  }
  
  process.exit(0);
})();
