import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  getRoot(): string {
    return `<h1 style="font-family:sans-serif; text-align:center; margin-top:2rem;">FixFlow API is running</h1>`;
  }
}
