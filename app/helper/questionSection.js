class DnsQuestion {
    qclass = 1;
    qname = "";
    qtype = 1;

    constructor (params) {
        if (params) this.initFromParams(params);

        return this;
    }

    initFromBuffer (buf, bufOffset=0) {
        const qnameFragments = new Array();

        let length = buf.readUInt8(bufOffset);
        let start = bufOffset + 1

        while (length !== 0) {
            if (length >> 6 === 0b11) {
                bufOffset = buf.readUInt16BE(bufOffset) & 0x3FFF;
                length = buf.readUInt8(bufOffset);
                start = bufOffset + 1
            }
            const fragment = buf.subarray(start, start + length)
            qnameFragments.push(fragment);
            bufOffset = start + length;
            length = buf.readUInt8(bufOffset);
            start = bufOffset + 1
        }

        this.qname = qnameFragments.join(".");

        bufOffset += 1;
        this.qtype = buf.readUInt16BE(bufOffset);
        this.qclass = buf.readUInt16BE(bufOffset + 2);

        return this;

    }

    initFromParams (params) {
        const {
            qname="",
            qtype=1,
            qclass=1
        } = params

        this.qname = qname;
        this.qtype = qtype;
        this.qclass = qclass;
    }

    getBufferLength () {
        return this.qname.length + 6;
            // each non period ascii char is one byte
            //  each period is replaced with a single byte length label
            //  plus one byte for the leading length label
            //  plus one byte for the \x00 terminator
            //  plus two bytes for the type
            //  plus two bytes for the class
    }

    toBuffer () {
        const questionBuffer = Buffer.alloc(this.getBufferLength());
        this.toExistingBuffer(questionBuffer);

        return questionBuffer;
    }

    toExistingBuffer (buf, offset=0) {
        const qnameFragments = this.qname.split(".");

        // write 1 byte length label + <length> byte content
        for (const fragment of qnameFragments) {
            buf.writeUIntBE(fragment.length, offset, 1);
            buf.write(fragment, offset + 1)
            offset += 1 + fragment.length
        }

        // write 1byte \x00 terminator
        buf.writeUIntBE(0, offset, 1);
        offset += 1

        // write 2 byte type
        buf.writeUInt16BE(this.qtype, offset);
        offset += 2

        // write 2 byte class
        buf.writeUInt16BE(this.qtype, offset);
        offset += 2

        return buf, offset
    }

}

module.exports.DnsQuestion = DnsQuestion;