const { DnsQuestion } = require("./questionSection.js");

class DnsHeader {
    constructor() {
        this.id = 0;
        this.qr = 0;
        this.opcode = 0;
        this.rd = 0;
        this.rcode = 0;
        this.qdcount = 1;
        this.ancount = 0;
        this.nscount = 0;
        this.arcount = 0;
    }

    initFromParams(params) {
        Object.assign(this, params);
    }

    randomizeId() {
        this.id = Math.floor(Math.random() * 65536);
    }

    toBuffer() {
        const buf = Buffer.alloc(12);
        buf.writeUInt16BE(this.id, 0);
        let flags = (this.qr << 15) | (this.opcode << 11) | (this.rd << 8) | this.rcode;
        buf.writeUInt16BE(flags, 2);
        buf.writeUInt16BE(this.qdcount, 4);
        buf.writeUInt16BE(this.ancount, 6);
        buf.writeUInt16BE(this.nscount, 8);
        buf.writeUInt16BE(this.arcount, 10);
        return buf;
    }

    initFromBuffer(buf) {
        this.id = buf.readUInt16BE(0);
        const flags = buf.readUInt16BE(2);
        this.qr = (flags >> 15) & 0x1;
        this.opcode = (flags >> 11) & 0xf;
        this.rd = (flags >> 8) & 0x1;
        this.rcode = flags & 0xf;
        this.qdcount = buf.readUInt16BE(4);
        this.ancount = buf.readUInt16BE(6);
        this.nscount = buf.readUInt16BE(8);
        this.arcount = buf.readUInt16BE(10);
        return this;
    }
}

class DnsAnswer {
    constructor(params) {
        Object.assign(this, params);
    }

    toBuffer() {
        // Only supports A records for now
        const name = Buffer.from([0xc0, 0x0c]); // pointer to domain name at offset 12
        const type = Buffer.alloc(2); type.writeUInt16BE(this.type, 0);
        const qclass = Buffer.alloc(2); qclass.writeUInt16BE(this.class, 0);
        const ttl = Buffer.alloc(4); ttl.writeUInt32BE(this.ttl, 0);
        const rdlength = Buffer.alloc(2); rdlength.writeUInt16BE(this.rdata.length, 0);
        return Buffer.concat([name, type, qclass, ttl, rdlength, this.rdata]);
    }
}

class DnsQuery {
    constructor() {
        this.header = new DnsHeader();
        this.questions = [];
        this.answers = [];
    }

    initFromBuffer(buf) {
        this.header.initFromBuffer(buf);
        let offset = 12;
        this.questions = [];
        for (let i = 0; i < this.header.qdcount; i++) {
            const question = new DnsQuestion();
            question.initFromBuffer(buf, offset);
            this.questions.push(question);
            offset += question.getBufferLength();
        }
        this.answers = [];
        for (let i = 0; i < this.header.ancount; i++) {
            // Parse answer (only supports A records)
            // Name (2 bytes pointer), Type (2), Class (2), TTL (4), RDLENGTH (2), RDATA (4 for IPv4)
            const name = buf.readUInt16BE(offset); // pointer
            offset += 2;
            const type = buf.readUInt16BE(offset); offset += 2;
            const qclass = buf.readUInt16BE(offset); offset += 2;
            const ttl = buf.readUInt32BE(offset); offset += 4;
            const rdlength = buf.readUInt16BE(offset); offset += 2;
            const rdata = buf.slice(offset, offset + rdlength); offset += rdlength;
            this.answers.push(new DnsAnswer({ name, type, class: qclass, ttl, rdata }));
        }
        return this;
    }

    addQuestion(question) {
        this.questions.push(question);
        this.header.qdcount = this.questions.length;
    }

    addAnswer(answer) {
        this.answers.push(answer);
        this.header.ancount = this.answers.length;
    }

    toBuffer() {
        const headerBuf = this.header.toBuffer();
        const questionBufs = this.questions.map(q => q.toBuffer());
        const answerBufs = this.answers.map(a => a.toBuffer ? a.toBuffer() : Buffer.alloc(0));
        return Buffer.concat([headerBuf, ...questionBufs, ...answerBufs]);
    }
}

module.exports = { DnsQuery };