export class CreateBookDto {
    isbn?: string;
    title: string;
    authorId?: number;
    categoryId?: number;
    publisher?: string;
    publicationYear?: number;
    description?: string;
}
