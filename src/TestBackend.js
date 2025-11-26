import React, { useEffect, useState } from "react";

function TestBackend() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("http://localhost:5000/test-backend") // calling Node backend
      .then((res) => res.text())
      .then((data) => setMessage(data))
      .catch((err) => console.error(err));
  }, []);

  return (
    <div>
      <h1>React + Node Test</h1>
      <p>Backend says: {message}</p>
    </div>
  );
}

export default TestBackend;
