import {
  Injectable,
  Inject,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { FIXFLOW_STORE } from '../storage/storage.constants';
import { IFixFlowStorage } from '../storage/storage.interface';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { Category } from '../common/enums';

@Injectable()
export class CategoriesService {
  constructor(
    @Inject(FIXFLOW_STORE)
    private readonly storage: IFixFlowStorage,
  ) {}

  async create(dto: CreateCategoryDto): Promise<Category> {
    const existing = await this.storage.findCategoryByName(dto.name);
    if (existing) {
      throw new ConflictException(`Category with name "${dto.name}" already exists`);
    }

    return this.storage.createCategory({
      name: dto.name,
      description: dto.description,
      active: dto.active,
    });
  }

  async update(id: number, dto: UpdateCategoryDto): Promise<Category> {
    if (!dto || Object.keys(dto).length === 0) {
      throw new BadRequestException('Update body cannot be empty');
    }

    const category = await this.storage.findCategoryById(id);
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }

    if (dto.name && dto.name.toLowerCase() !== category.name.toLowerCase()) {
      const existing = await this.storage.findCategoryByName(dto.name);
      if (existing) {
        throw new ConflictException(`Category with name "${dto.name}" already exists`);
      }
    }

    const updated = await this.storage.updateCategory(id, dto);
    return updated!;
  }

  async findById(id: number): Promise<Category> {
    const category = await this.storage.findCategoryById(id);
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
    return category;
  }

  async listActive(): Promise<Category[]> {
    return this.storage.listCategories(true);
  }

  async listAll(): Promise<Category[]> {
    return this.storage.listCategories(false);
  }
}

