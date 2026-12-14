import fs from "node:fs";
import { Agent } from "undici";
import { program } from "commander";
import { config, languages, translate, translate_file, detect } from './lib.js';

let dispatcher = {};

const preset = () => {
  config.host = program.opts().host;
  config.api_key = program.opts().api_key;
  config.allowUnauthorized = program.opts().allowUnauthorized;
  dispatcher = new Agent({
    headersTimeout: 0,
    bodyTimeout: 0,
    connect: { rejectUnauthorized: !config.allowUnauthorized },
  });
}

program
  .name("libretranslate-helper")
  .description("CLI helper for LibreTranslate")
  .option("-u, --allow-unauthorized", "Allow unauthorized SSL connections", config.allowUnauthorized)
  .option("-h, --host <host>", "proto://host:port", config.host)
  .option("-a, --api_key <api_key>", "api key", config.api_key)
  .version("1.0.0");

program
  .command("translate")
  .description('Takes a text and translates it')
  .argument('<input>', 'input text')
  .option("--input-lang <lang>", "input language", config.input_lang)
  .option("--output-lang <lang>", "output language", config.output_lang)
  .action((input, options) => {
    preset();
    config.input_lang = options?.inputLang;
    config.output_lang = options?.outputLang;

    translate({dispatcher, input})
      .then((result) => {
        console.log(result);
      })
      .catch((err) => {
        console.error(err);
        process.exit(1);
      });
  });

program
  .command("translate-file")
  .description('Takes a file and translates it')
  .argument('<input>', 'input file path')
  .option("--input-lang <lang>", "input language", config.input_lang)
  .option("--output-lang <lang>", "output language", config.output_lang)
  .option("-o, --output <path>", "output file path")
  .action((input, options) => {
    preset();
    config.input_lang = options?.inputLang;
    config.output_lang = options?.outputLang;

    const output = options?.output || (
      input.replace(/(\.[^.]+)$/, `.${config.output_lang}$1`) +
        (/\.[^.]+$/.test(input) ? "" : `.${config.output_lang}`)
    );

    translate_file({dispatcher, input, output}).catch((err) => {
      console.error(err);
      process.exit(1);
    });
  });

program
  .command("languages")
  .description('List all available languages')
  .action(() => {
    preset();
    languages({dispatcher}).catch((err) => {
      console.error(err);
      process.exit(1);
    });
  });

program
  .command("detect")
  .description('Detect the language of a text')
  .option("-t, --text <text>", "input text")
  .option("-f, --file <file>", "input file")
  .action((options) => {
    preset();

    const text = options?.text;
    const file = options?.file;

    if (!text && !file) {
      console.error("Provide either --text or --file option");
      process.exit(1);
    }

    if (!!text) {
      detect({dispatcher, input: text}).catch((err) => {
        console.error(err);
        process.exit(1);
      });
    }

    if (!file)
      return;

    let data = "";
    try {
      data = fs.readFileSync(file, "utf8");
    } catch (err) {
      console.error(err);
      process.exit(1);
    }

    detect({dispatcher, input: data}).catch((err) => {
      console.error(err);
      process.exit(1);
    });
  });

program
  .command("config")
  .description('Get or set config properties')
  .argument('<property>', 'config property')
  .argument('[value]', 'new value of property')
  .action((property, value) => {
    if (config[property] === undefined) {
      console.error(`No such property "${property}"`);
      process.exit(1);
    }

    if (value !== undefined) {
      config[property] = value;
      fs.writeFileSync(config_path, JSON.stringify(config));
    } else {
      console.log(config[property]);
    }
  });

program.parse();
