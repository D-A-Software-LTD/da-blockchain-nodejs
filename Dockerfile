FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
COPY hardhat.config.js ./

RUN npm install

COPY contracts/ ./contracts/
COPY scripts/ ./scripts/
COPY src/ ./src/

RUN npx hardhat compile

EXPOSE 3000

CMD ["npm", "start"]
