import fs from "node:fs";
import envPaths from "env-paths";
import { Agent } from "undici";
import { fileTypeFromBuffer } from "file-type";

const DEFAULT_CONFIG = {
    host: "http://127.0.0.1:5000",
    input_lang: "de",
    output_lang: "en",
    api_key: "",
    allowUnauthorized: false
  };

const paths = envPaths("libretranslate-helper");
const config_path = `${paths.config}/config.json`;

if (!fs.existsSync(config_path)) {
  try {
    fs.mkdirSync(paths.config, { recursive: true });
    fs.writeFileSync(config_path, JSON.stringify(DEFAULT_CONFIG));
  } catch (err) {
    console.error(err);
  }
}

export const config = (() => {
  let parsed = true;
  let res = {};
  try {
    res = JSON.parse(fs.readFileSync(config_path, "utf8"));
  } catch (err) {
    console.error(err);
    parsed = false;
  }

  if (!parsed)
    return DEFAULT_CONFIG;

  if (!res.host)
    res.host = DEFAULT_CONFIG.host;

  if (!res.input_lang)
    res.input_lang = DEFAULT_CONFIG.input_lang;

  if (!res.output_lang)
    res.output_lang = DEFAULT_CONFIG.output_lang;

  if (!res.allowUnauthorized)
    res.allowUnauthorized = DEFAULT_CONFIG.allowUnauthorized;
  return res;
})();

const _config = config;

export async function languages({dispatcher = {}, config = _config}) {
  let create_dispatcher = !(dispatcher instanceof Agent);
  if (create_dispatcher) {
    dispatcher = new Agent({
      headersTimeout: 0,
      bodyTimeout: 0,
      connect: { rejectUnauthorized: !config.allowUnauthorized },
    });
  }

  const res = await fetch(`${config.host}/languages`, {
    dispatcher,
    method: "GET",
    // bun
    timeout: false,
    tls: {
      rejectUnauthorized: !config.allowUnauthorized
    }
  });

  const result = await res.json();
  console.log(result);

  if (create_dispatcher)
    dispatcher.close();
}

export async function translate({input, dispatcher = {}, config = _config}) {
  let create_dispatcher = !(dispatcher instanceof Agent);
  if (create_dispatcher) {
    dispatcher = new Agent({
      headersTimeout: 0,
      bodyTimeout: 0,
      connect: { rejectUnauthorized: !config.allowUnauthorized },
    });
  }

  const res = await fetch(`${config.host}/translate`, {
    dispatcher,
	  method: "POST",
	  body: JSON.stringify({
		  q: input,
		  source: config.input_lang,
		  target: config.output_lang,
		  format: "text",
		  alternatives: 3,
		  api_key: config.api_key
	  }),
	  headers: { "Content-Type": "application/json" },
    // bun
    timeout: false,
    tls: {
      rejectUnauthorized: !config.allowUnauthorized
    }
  });

  const result = await res.json();

  if (create_dispatcher)
    dispatcher.close();

  return result.translatedText;
}

export async function translate_file({input,
				      output,
				      dispatcher = {},
				      config = _config}) {
  let create_dispatcher = !(dispatcher instanceof Agent);
  if (create_dispatcher) {
    dispatcher = new Agent({
      headersTimeout: 0,
      bodyTimeout: 0,
      connect: { rejectUnauthorized: !config.allowUnauthorized },
    });
  }

  const data = fs.readFileSync(input);
  const type = await fileTypeFromBuffer(data);
  const file = new Blob([data], { type: type?.mime || "text/plain" });
  const form = new FormData();
  form.append("file", file, input);
  form.append("source", config.input_lang);
  form.append("target", config.output_lang);
  form.append("api_key", config.api_key);

  let res = await fetch(`${config.host}/translate_file`, {
    dispatcher,
	  method: "POST",
	  body: form,
    // bun
    timeout: false,
    tls: {
      rejectUnauthorized: !config.allowUnauthorized
    }
  });

  const result = await res.json();

  if (result?.error) {
    throw new Error(result.error);
  }

  const translatedFileUrl = (config.host +
    result.translatedFileUrl.slice(result.translatedFileUrl.indexOf("/download_file")));

  res = await fetch(`${translatedFileUrl}`, {
    dispatcher,
    // bun
    timeout: false,
    tls: {
      rejectUnauthorized: !config.allowUnauthorized
    }
  });

  if (!res.ok) {
    throw new Error(`Failed to download translated file: ${res.status} ${res.statusText}`);
  }

  const bytes = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(output, bytes);

  if (create_dispatcher)
    dispatcher.close();
}

export async function detect({input, dispatcher = {}, config = _config}) {
  let create_dispatcher = !(dispatcher instanceof Agent);
  if (create_dispatcher) {
    dispatcher = new Agent({
      headersTimeout: 0,
      bodyTimeout: 0,
      connect: { rejectUnauthorized: !config.allowUnauthorized },
    
    });
  }

  const res = await fetch(`${config.host}/detect`, {
    dispatcher,
	  method: "POST",
	  body: JSON.stringify({
		  q: input,
		  api_key: config.api_key
	  }),
	  headers: { "Content-Type": "application/json" },
    // bun
    timeout: false,
    tls: {
      rejectUnauthorized: !config.allowUnauthorized
    }
  });

  const result = await res.json();
  console.log(result);

  if (create_dispatcher)
    dispatcher.close();
}
