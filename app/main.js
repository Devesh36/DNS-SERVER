const dgram = require("dgram");
const { DnsQuestion } = require("./helper/questionSection.js");
const { DnsQuery } = require("./helper/dnsquery.js");


let resolver;

for (let i = 0; i < process.argv.length; i++) {
  if (process.argv[i] === "--resolver") {
    resolver = process.argv[i + 1];
    i++;
  }
}

const udpSocket = dgram.createSocket("udp4");
udpSocket.bind(2053, "127.0.0.1");

udpSocket.on("message", async (buf, rinfo) => {
  try {
    const request = new DnsQuery().initFromBuffer(buf);
    const response = new DnsQuery();

    // init response header, cloning id and qdcount from request
    response.header.initFromParams({
        id: request.header.id,
        opcode: request.header.opcode,
        qr: 1,
        qdcount: request.header.qdcount,
        rd: request.header.rd,
        rcode: (request.header.opcode === 0) ? 0 : 4
    })

    // clone request questions into response
    response.questions = request.questions.map(question => new DnsQuestion(question));

    for (const question of response.questions) {
      const forwardQuery = new DnsQuery();
      forwardQuery.header.initFromParams(request.header);
      forwardQuery.header.randomizeId();

      forwardQuery.addQuestion(question);
      const forwardQueryBuffer = forwardQuery.toBuffer();

      // send forwardQuery out over the wire
      // await response
      // parse response query and copy answer into response

      const upStreamSocket = dgram.createSocket("udp4");
      const [addr, port] = resolver.split(":")
      upStreamSocket.bind();

      const listeningPromise = new Promise((resolve, reject) => {
        upStreamSocket.on("listening", () => { resolve("listening") })
      });
      await listeningPromise;

      const messagePromise = new Promise((resolve, reject) => {
        upStreamSocket.on("message", (buf, rinfo) => {
          upstreamResponse = new DnsQuery().initFromBuffer(buf);
          upStreamSocket.close()
          resolve(upstreamResponse.answers[0])
        })
      })

      upStreamSocket.send(forwardQueryBuffer, parseInt(port), addr)
      const answer = await messagePromise;

      if (answer) response.addAnswer(answer);
    }

    // write response to buffer in order to send out over the wire
    const responseBuffer = response.toBuffer();
    udpSocket.send(responseBuffer, rinfo.port, rinfo.address);
  } catch (e) {
    console.log(`Error receiving data: ${e}`);
  }
});

udpSocket.on("error", (err) => {
  console.log(`Error: ${err}`);
});

udpSocket.on("listening", () => {
  const address = udpSocket.address();
  console.log(`Server listening ${address.address}:${address.port}`);
});